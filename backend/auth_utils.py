"""
Battery Vehicle Wristband ERP + CMS - Auth utilities.
Supports both:
  1) Legacy Bearer token in Authorization header (still accepted)
  2) httpOnly cookie based auth with CSRF token (preferred, set by /auth/login)
"""
import os
import secrets
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException, Request, Response, Depends
from typing import Optional

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

COOKIE_NAME = "access_token"
CSRF_COOKIE = "csrf_token"        # readable by JS
CSRF_HEADER = "X-CSRF-Token"

# Methods that require CSRF verification when using cookie auth
UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str, extra: dict | None = None) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS),
        "type": "access",
    }
    if extra:
        payload.update(extra)
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])


def generate_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def cookie_kwargs() -> dict:
    """Cookie options tuned via env. In prod set COOKIE_SECURE=true and COOKIE_SAMESITE=strict."""
    secure = os.environ.get("COOKIE_SECURE", "false").lower() == "true"
    samesite = os.environ.get("COOKIE_SAMESITE", "lax").lower()
    if samesite not in ("lax", "strict", "none"):
        samesite = "lax"
    return {"secure": secure, "samesite": samesite, "path": "/"}


def set_auth_cookies(response: Response, token: str, csrf: str) -> None:
    kw = cookie_kwargs()
    max_age = ACCESS_TOKEN_EXPIRE_HOURS * 3600
    response.set_cookie(COOKIE_NAME, token, httponly=True, max_age=max_age, **kw)
    # CSRF cookie is readable by JS so client can echo it in X-CSRF-Token header
    response.set_cookie(CSRF_COOKIE, csrf, httponly=False, max_age=max_age, **kw)


def clear_auth_cookies(response: Response) -> None:
    kw = cookie_kwargs()
    response.delete_cookie(COOKIE_NAME, path=kw["path"])
    response.delete_cookie(CSRF_COOKIE, path=kw["path"])


def _extract_token(request: Request) -> Optional[str]:
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:]
    return request.cookies.get(COOKIE_NAME)


def _verify_csrf(request: Request) -> None:
    """If auth is via cookie, POST/PUT/PATCH/DELETE MUST carry a matching CSRF header."""
    if request.method.upper() not in UNSAFE_METHODS:
        return
    # If Authorization Bearer is used, skip CSRF (server-side script use case)
    if request.headers.get("Authorization", "").startswith("Bearer "):
        return
    cookie_csrf = request.cookies.get(CSRF_COOKIE)
    header_csrf = request.headers.get(CSRF_HEADER) or request.headers.get(CSRF_HEADER.lower())
    if not cookie_csrf or not header_csrf or not secrets.compare_digest(cookie_csrf, header_csrf):
        raise HTTPException(status_code=403, detail="CSRF token missing or invalid")


async def get_current_user(request: Request) -> dict:
    """Returns the current user dict (staff or devotee)."""
    from database import db  # local import to keep this module standalone

    token = _extract_token(request)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = decode_token(token)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    # CSRF enforcement for cookie-based auth on unsafe methods
    _verify_csrf(request)

    user_id = payload.get("sub")
    role = payload.get("role")
    coll = "devotees" if role == "devotee" else "users"
    user = await db[coll].find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    user["role"] = role
    if role != "devotee":
        user.setdefault("permissions", None)
    return user


def require_roles(*roles: str):
    async def _dep(user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Forbidden - insufficient role")
        return user

    return _dep


ALL_STAFF_ROLES = ("super_admin", "admin", "counter_operator", "manager", "driver", "protocol_officer")
