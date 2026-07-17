"""
Battery Vehicle Wristband Management System (ERP + CMS)
Main FastAPI server. All endpoints prefixed with /api.
"""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import io
import base64
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import qrcode
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Query, UploadFile, File
from fastapi.responses import Response
from starlette.middleware.cors import CORSMiddleware

from models import (
    now_iso, new_id,
    LoginRequest, SendOtpRequest, VerifyOtpRequest,
    UserCreate, UserUpdate, DevoteeProfile,
    Counter, JourneySlot, Shift, Vehicle, Route, WristbandColor, Fare, Quota,
    BookingCreate, SpotBookingCreate, PaymentCollect,
    ProtocolRequest, ReprintRequest, ApprovalAction,
    StockEntry, CashCollection,
    CmsPage, Announcement, NewsItem, Faq, Banner, GalleryItem,
    QrScanRequest,
)
from pydantic import BaseModel, Field
from auth_utils import (
    hash_password, verify_password, create_access_token, decode_token,
    get_current_user, require_roles, ALL_STAFF_ROLES,
    COOKIE_NAME, CSRF_COOKIE, CSRF_HEADER, set_auth_cookies, clear_auth_cookies, cookie_kwargs, generate_csrf_token,
)
from integrations import whatsapp, payment, aadhaar_ocr, integration_status

# ------------ Setup ------------
from database import db, close as db_close

app = FastAPI(title="Temple Battery Vehicle ERP + CMS")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("wristband-erp")

TEMPLE_NAME = os.environ.get("TEMPLE_NAME", "Shri Mata Vaishno Devi Shrine Board")


def _validate_mobile(mobile: str) -> str:
    """Enforce exactly 10 digits (Indian mobile). Strips +91, spaces, dashes."""
    if not mobile:
        raise HTTPException(status_code=400, detail="Mobile number is required")
    m = "".join(c for c in mobile if c.isdigit())
    if m.startswith("91") and len(m) == 12:
        m = m[2:]
    if len(m) != 10 or not m.isdigit():
        raise HTTPException(status_code=400, detail="Mobile number must be exactly 10 digits")
    return m


# ------------ Helpers ------------
async def audit(user: dict, action: str, entity: str, entity_id: str = "", details: dict | None = None):
    doc = {
        "id": new_id(),
        "user_id": user.get("id"),
        "user_role": user.get("role"),
        "user_name": user.get("name", user.get("email", "")),
        "action": action,
        "entity": entity,
        "entity_id": entity_id,
        "details": details or {},
        "created_at": now_iso(),
    }
    await db.audit_logs.insert_one(doc)


async def notify_whatsapp(mobile: str, message: str, meta: dict | None = None):
    """Sends via Twilio if configured, else logs to db (mock)."""
    if not mobile:
        return None
    return await whatsapp.send(mobile, message, meta)


async def next_transaction_id() -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"BV{year}"
    counter = await db.counters_seq.find_one_and_update(
        {"_id": "txn"}, {"$inc": {"seq": 1}}, upsert=True, return_document=True
    )
    seq = counter["seq"] if counter else 1
    return f"{prefix}{seq:07d}"


def qr_png_base64(payload: str) -> str:
    qr = qrcode.QRCode(box_size=6, border=2)
    qr.add_data(payload)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()


# ------------ Health ------------
@api.get("/")
async def root():
    return {"message": "Temple Wristband ERP API", "temple": TEMPLE_NAME, "integrations": integration_status()}


@api.get("/integrations/status")
async def get_integration_status():
    return integration_status()


# ------------ Payment (Razorpay when configured) ------------
class CreateOrderRequest(BaseModel):
    booking_id: str


@api.post("/payment/order")
async def create_payment_order(body: CreateOrderRequest, current: dict = Depends(get_current_user)):
    b = await db.bookings.find_one({"id": body.booking_id}, {"_id": 0})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    if b.get("payment_status") == "paid":
        raise HTTPException(status_code=400, detail="Already paid")
    order = payment.create_order(float(b.get("amount", 0)), receipt=b["transaction_id"])
    await db.bookings.update_one({"id": body.booking_id}, {"$set": {"payment_order_id": order["order_id"], "payment_provider": order["provider"]}})
    return order


class VerifyPaymentRequest(BaseModel):
    booking_id: str
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    razorpay_signature: Optional[str] = None


@api.post("/payment/verify")
async def verify_payment(body: VerifyPaymentRequest, current: dict = Depends(get_current_user)):
    b = await db.bookings.find_one({"id": body.booking_id})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    ok = True
    if body.razorpay_order_id and body.razorpay_payment_id and body.razorpay_signature:
        ok = payment.verify_signature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature)
    if not ok:
        raise HTTPException(status_code=400, detail="Payment signature verification failed")
    await db.bookings.update_one({"id": body.booking_id}, {"$set": {
        "payment_status": "paid",
        "status": "paid",
        "payment_mode": "online",
        "payment_id": body.razorpay_payment_id or "mock_pay",
    }})
    await audit(current, "payment_verified", "booking", body.booking_id)
    return {"ok": True}


# ============================================================
# AUTH
# ============================================================
@api.post("/auth/login")
async def login(body: LoginRequest, response: Response):
    email = body.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user.get("active", True):
        raise HTTPException(status_code=403, detail="Account disabled")
    token = create_access_token(user["id"], email, user["role"])
    csrf = generate_csrf_token()
    set_auth_cookies(response, token, csrf)
    user.pop("password_hash", None)
    user.pop("_id", None)
    user.setdefault("permissions", None)
    # Return token in body for legacy Bearer clients too; frontend uses cookie by default.
    return {"token": token, "csrf_token": csrf, "user": user}


@api.get("/auth/me")
async def me(current: dict = Depends(get_current_user)):
    return current


@api.post("/auth/logout")
async def logout(response: Response, current: dict = Depends(get_current_user)):
    await audit(current, "logout", "auth")
    clear_auth_cookies(response)
    return {"ok": True}


@api.post("/auth/devotee/send-otp")
async def send_otp(body: SendOtpRequest):
    mobile = _validate_mobile(body.mobile)
    code = "123456"
    await db.otp_codes.update_one(
        {"mobile": mobile},
        {"$set": {"mobile": mobile, "code": code, "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()}},
        upsert=True,
    )
    await notify_whatsapp(mobile, f"Your OTP for Battery Vehicle Booking is {code}. Valid for 10 mins.")
    return {"ok": True, "mock_otp": code, "message": "OTP sent (mock). Use 123456."}


@api.post("/auth/devotee/verify-otp")
async def verify_otp(body: VerifyOtpRequest, response: Response):
    mobile = _validate_mobile(body.mobile)
    rec = await db.otp_codes.find_one({"mobile": mobile})
    if not rec or rec.get("code") != body.otp:
        raise HTTPException(status_code=401, detail="Invalid OTP")
    devotee = await db.devotees.find_one({"mobile": mobile}, {"_id": 0})
    if not devotee:
        devotee = {
            "id": new_id(),
            "mobile": mobile,
            "name": body.name or "",
            "aadhaar_no": "",
            "aadhaar_name": "",
            "aadhaar_front_url": "",
            "aadhaar_back_url": "",
            "photo_url": "",
            "address": "",
            "gender": "",
            "age": None,
            "ocr_verified": False,
            "profile_complete": False,
            "created_at": now_iso(),
        }
        await db.devotees.insert_one(dict(devotee))
        devotee.pop("_id", None)
    await db.otp_codes.delete_one({"mobile": mobile})
    token = create_access_token(devotee["id"], f"devotee:{mobile}", "devotee")
    csrf = generate_csrf_token()
    set_auth_cookies(response, token, csrf)
    return {"token": token, "csrf_token": csrf, "user": {**devotee, "role": "devotee"}}


@api.put("/devotees/me")
async def update_my_profile(body: DevoteeProfile, current: dict = Depends(require_roles("devotee"))):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    # Mock OCR name matching
    if body.aadhaar_name and body.name:
        update["ocr_verified"] = body.aadhaar_name.strip().lower() == body.name.strip().lower()
    if body.name and body.aadhaar_no:
        update["profile_complete"] = True
    await db.devotees.update_one({"id": current["id"]}, {"$set": update})
    updated = await db.devotees.find_one({"id": current["id"]}, {"_id": 0})
    return updated


@api.post("/devotees/mock-ocr")
async def mock_ocr(file: UploadFile = File(...), current: dict = Depends(require_roles("devotee"))):
    """Aadhaar OCR endpoint. Uses Gemini Vision when EMERGENT_LLM_KEY is set, mock otherwise.
    Kept endpoint name for backward compatibility."""
    contents = await file.read()
    mime = file.content_type or ""
    result = await aadhaar_ocr.extract(contents, mime)
    result["size_bytes"] = len(contents)
    return result


# ============================================================
# USERS (Staff) - Super Admin
# ============================================================
@api.get("/users")
async def list_users(current: dict = Depends(require_roles("super_admin", "admin"))):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(1000)
    return users


@api.post("/users")
async def create_user(body: UserCreate, current: dict = Depends(require_roles("super_admin"))):
    email = body.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already exists")
    doc = {
        "id": new_id(),
        "email": email,
        "password_hash": hash_password(body.password),
        "name": body.name,
        "role": body.role,
        "phone": body.phone or "",
        "counter_id": body.counter_id,
        "shift_id": body.shift_id,
        "vehicle_id": body.vehicle_id,
        "active": body.active,
        "permissions": body.permissions,
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    await audit(current, "create", "user", doc["id"], {"email": email, "role": body.role})
    doc.pop("password_hash", None)
    doc.pop("_id", None)
    return doc


@api.put("/users/{uid}")
async def update_user(uid: str, body: UserUpdate, current: dict = Depends(require_roles("super_admin"))):
    update = {k: v for k, v in body.model_dump().items() if v is not None and k != "password"}
    if body.password:
        update["password_hash"] = hash_password(body.password)
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")
    r = await db.users.update_one({"id": uid}, {"$set": update})
    if r.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await audit(current, "update", "user", uid, {"fields": list(update.keys())})
    return {"ok": True}


@api.delete("/users/{uid}")
async def delete_user(uid: str, current: dict = Depends(require_roles("super_admin"))):
    r = await db.users.delete_one({"id": uid})
    if r.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await audit(current, "delete", "user", uid)
    return {"ok": True}


# ============================================================
# CONFIGURATION - Counters, Slots, Shifts, Vehicles, Routes, Colors, Fares, Quotas
# ============================================================
def _crud_router(name: str, collection: str, model_cls, roles=("super_admin",)):
    """Generate simple CRUD endpoints for configuration entities."""

    @api.get(f"/{name}")
    async def _list(current: dict = Depends(get_current_user)):
        items = await db[collection].find({}, {"_id": 0}).to_list(1000)
        return items

    @api.post(f"/{name}")
    async def _create(body: model_cls, current: dict = Depends(require_roles(*roles))):
        doc = {"id": new_id(), **body.model_dump(), "created_at": now_iso()}
        await db[collection].insert_one(dict(doc))
        await audit(current, "create", name, doc["id"])
        doc.pop("_id", None)
        return doc

    @api.put(f"/{name}/{{item_id}}")
    async def _update(item_id: str, body: model_cls, current: dict = Depends(require_roles(*roles))):
        update = body.model_dump()
        r = await db[collection].update_one({"id": item_id}, {"$set": update})
        if r.matched_count == 0:
            raise HTTPException(status_code=404, detail=f"{name} not found")
        await audit(current, "update", name, item_id)
        return {"ok": True}

    @api.delete(f"/{name}/{{item_id}}")
    async def _delete(item_id: str, current: dict = Depends(require_roles(*roles))):
        r = await db[collection].delete_one({"id": item_id})
        if r.deleted_count == 0:
            raise HTTPException(status_code=404, detail=f"{name} not found")
        await audit(current, "delete", name, item_id)
        return {"ok": True}


_crud_router("counters", "counters", Counter)
_crud_router("slots", "slots", JourneySlot)
_crud_router("shifts", "shifts", Shift)
_crud_router("vehicles", "vehicles", Vehicle)
_crud_router("routes", "routes", Route)
_crud_router("wristband-colors", "wristband_colors", WristbandColor)
_crud_router("fares", "fares", Fare)
_crud_router("quotas", "quotas", Quota)


# ============================================================
# BOOKINGS
# ============================================================
async def _get_fare(journey_type: str, num_persons: int):
    """Returns (total_with_gst, base, gst_amount) rounded to 2 decimals."""
    fare = await db.fares.find_one({"journey_type": journey_type})
    if not fare:
        return 0.0, 0.0, 0.0
    base = float(fare["amount"]) * num_persons
    gst_pct = float(fare.get("gst_percent", 18) or 0)
    gst_amt = round(base * gst_pct / 100.0, 2)
    total = round(base + gst_amt, 2)
    return total, round(base, 2), gst_amt


async def _get_wristband_color(journey_type: str) -> Optional[dict]:
    color = await db.wristband_colors.find_one({"journey_type": journey_type}, {"_id": 0})
    return color


async def _enforce_quota(journey_date: str, slot_id: Optional[str], counter_id: Optional[str], journey_type: str, num_persons: int) -> None:
    """Reject the booking if it would breach a configured quota."""
    quotas = await db.quotas.find({}, {"_id": 0}).to_list(200)
    if not quotas:
        return
    used_by_date = await db.bookings.count_documents({"journey_date": journey_date, "cancelled": {"$ne": True}})
    used_by_slot = await db.bookings.count_documents({"journey_date": journey_date, "slot_id": slot_id, "cancelled": {"$ne": True}}) if slot_id else 0
    used_by_counter = await db.bookings.count_documents({"journey_date": journey_date, "counter_id": counter_id, "cancelled": {"$ne": True}}) if counter_id else 0
    used_by_type = await db.bookings.count_documents({"journey_date": journey_date, "journey_type": journey_type, "cancelled": {"$ne": True}}) if journey_type in ("vip", "protocol") else 0
    for q in quotas:
        # Match: quota.journey_date == None means any date, else must equal
        if q.get("journey_date") and q["journey_date"] != journey_date:
            continue
        cap = int(q.get("count", 0) or 0)
        if cap <= 0:
            continue
        t = q.get("type")
        if t == "daily" and used_by_date + num_persons > cap:
            raise HTTPException(status_code=400, detail=f"Daily quota exceeded for {journey_date} (cap {cap})")
        if t == "slot" and q.get("slot_id") == slot_id and used_by_slot + num_persons > cap:
            raise HTTPException(status_code=400, detail=f"Slot quota exceeded (cap {cap})")
        if t == "counter" and q.get("counter_id") == counter_id and used_by_counter + num_persons > cap:
            raise HTTPException(status_code=400, detail=f"Counter quota exceeded (cap {cap})")
        if t in ("vip", "protocol") and t == journey_type and used_by_type + num_persons > cap:
            raise HTTPException(status_code=400, detail=f"{t.upper()} quota exceeded (cap {cap})")


@api.post("/bookings")
async def create_booking(body: BookingCreate, current: dict = Depends(get_current_user)):
    """Devotee online booking or admin/counter booking."""
    txn = await next_transaction_id()
    devotee_id = body.devotee_id or (current["id"] if current["role"] == "devotee" else None)
    devotee = await db.devotees.find_one({"id": devotee_id}, {"_id": 0}) if devotee_id else None

    await _enforce_quota(body.journey_date, body.slot_id, body.counter_id, body.journey_type, body.num_persons)

    amount, base_amount, gst_amount = await _get_fare(body.journey_type, body.num_persons)
    color = await _get_wristband_color(body.journey_type)

    qr_payload = txn  # keep it simple; driver scans transaction id
    doc = {
        "id": new_id(),
        "transaction_id": txn,
        "devotee_id": devotee_id,
        "devotee_name": (devotee or {}).get("name") or body.devotee_name or "",
        "devotee_mobile": (devotee or {}).get("mobile") or body.devotee_mobile or "",
        "journey_date": body.journey_date,
        "slot_id": body.slot_id,
        "journey_type": body.journey_type,
        "num_persons": body.num_persons,
        "amount": amount,
        "base_amount": base_amount,
        "gst_amount": gst_amount,
        "payment_mode": body.payment_mode,
        "payment_status": "paid" if body.payment_mode == "online" else "pending",
        "source": body.source,
        "counter_id": body.counter_id,
        "wristband_color": (color or {}).get("hex", "#2D6A4F"),
        "wristband_color_name": (color or {}).get("name", "Green"),
        "qr_data": qr_payload,
        "status": "paid" if body.payment_mode == "online" else "pending",
        "up_verified_at": None,
        "down_verified_at": None,
        "printed_at": None,
        "reprint_count": 0,
        "cancelled": False,
        "remarks": body.remarks or "",
        "is_group": body.is_group or (body.num_persons > 1 and (body.member_names or [])),
        "group_leader_name": body.group_leader_name or ((devotee or {}).get("name") or body.devotee_name or ""),
        "member_names": body.member_names or [],
        "created_by": current["id"],
        "created_at": now_iso(),
    }
    await db.bookings.insert_one(dict(doc))
    await audit(current, "create", "booking", doc["id"], {"txn": txn, "group": doc["is_group"], "n": body.num_persons})

    # WhatsApp notification (mock)
    mobile = doc["devotee_mobile"]
    if mobile:
        group_suffix = f"\nGroup Size: {body.num_persons}" if doc["is_group"] else ""
        msg = (
            f"Dear Devotee,\nYour Battery Vehicle booking is Successfully Registered.\n"
            f"Transaction: {txn}\nDate: {body.journey_date}\nSlot: {body.slot_id}{group_suffix}\n"
            f"Please visit the counter to collect your wristband."
        )
        await notify_whatsapp(mobile, msg, {"txn": txn})

    doc.pop("_id", None)
    return doc


@api.post("/bookings/spot")
async def spot_booking(body: SpotBookingCreate, current: dict = Depends(require_roles("counter_operator", "admin", "super_admin"))):
    """Counter operator instant booking + payment + wristband."""
    mobile = _validate_mobile(body.mobile)
    # Find or create devotee
    devotee = await db.devotees.find_one({"mobile": mobile}, {"_id": 0})
    if not devotee:
        devotee = {
            "id": new_id(),
            "mobile": mobile,
            "name": body.devotee_name,
            "aadhaar_no": body.aadhaar_no or "",
            "created_at": now_iso(),
        }
        await db.devotees.insert_one(dict(devotee))

    txn = await next_transaction_id()
    color = await _get_wristband_color(body.journey_type)
    _, base_amount, gst_amount = await _get_fare(body.journey_type, body.num_persons)
    await _enforce_quota(body.journey_date, body.slot_id, body.counter_id, body.journey_type, body.num_persons)
    doc = {
        "id": new_id(),
        "transaction_id": txn,
        "devotee_id": devotee["id"],
        "devotee_name": body.devotee_name,
        "devotee_mobile": mobile,
        "journey_date": body.journey_date,
        "slot_id": body.slot_id,
        "journey_type": body.journey_type,
        "num_persons": body.num_persons,
        "amount": body.amount_collected,
        "base_amount": base_amount,
        "gst_amount": gst_amount,
        "payment_mode": body.payment_mode,
        "payment_status": "paid",
        "source": "spot",
        "counter_id": body.counter_id,
        "wristband_color": (color or {}).get("hex", "#2D6A4F"),
        "wristband_color_name": (color or {}).get("name", "Green"),
        "qr_data": txn,
        "status": "paid",
        "printed_at": None,
        "up_verified_at": None,
        "down_verified_at": None,
        "reprint_count": 0,
        "cancelled": False,
        "is_group": bool(body.is_group or (body.num_persons > 1 and body.member_names)),
        "group_leader_name": body.group_leader_name or body.devotee_name,
        "member_names": body.member_names or [],
        "created_by": current["id"],
        "created_at": now_iso(),
    }
    await db.bookings.insert_one(dict(doc))
    await audit(current, "spot_booking", "booking", doc["id"], {"txn": txn})
    if body.mobile:
        await notify_whatsapp(mobile, f"Spot booking confirmed. Txn: {txn}", {"txn": txn})
    doc.pop("_id", None)
    return doc


@api.get("/bookings")
async def list_bookings(
    q: Optional[str] = None,
    status: Optional[str] = None,
    journey_date: Optional[str] = None,
    devotee_id: Optional[str] = None,
    counter_id: Optional[str] = None,
    limit: int = 200,
    current: dict = Depends(get_current_user),
):
    query = {}
    if current["role"] == "devotee":
        query["devotee_id"] = current["id"]
    if devotee_id:
        query["devotee_id"] = devotee_id
    if status:
        query["status"] = status
    if journey_date:
        query["journey_date"] = journey_date
    if counter_id:
        query["counter_id"] = counter_id
    if q:
        query["$or"] = [
            {"transaction_id": {"$regex": q, "$options": "i"}},
            {"devotee_mobile": {"$regex": q, "$options": "i"}},
            {"devotee_name": {"$regex": q, "$options": "i"}},
            {"qr_data": q},
        ]
    items = await db.bookings.find(query, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return items


@api.get("/bookings/{bid}")
async def get_booking(bid: str, current: dict = Depends(get_current_user)):
    b = await db.bookings.find_one({"$or": [{"id": bid}, {"transaction_id": bid}]}, {"_id": 0})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    return b


@api.post("/bookings/{bid}/collect-payment")
async def collect_payment(bid: str, body: PaymentCollect, current: dict = Depends(require_roles("counter_operator", "admin", "super_admin"))):
    b = await db.bookings.find_one({"id": bid})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    await db.bookings.update_one(
        {"id": bid},
        {"$set": {"payment_status": "paid", "payment_mode": body.payment_mode, "amount": body.amount, "status": "paid"}},
    )
    await audit(current, "collect_payment", "booking", bid, {"amount": body.amount, "mode": body.payment_mode})
    return {"ok": True}


@api.post("/bookings/{bid}/print")
async def mark_printed(bid: str, current: dict = Depends(require_roles("counter_operator", "admin", "super_admin"))):
    b = await db.bookings.find_one({"id": bid})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    if b.get("payment_status") != "paid":
        raise HTTPException(status_code=400, detail="Payment not collected")
    await db.bookings.update_one({"id": bid}, {"$set": {"status": "printed", "printed_at": now_iso()}})
    # Decrement stock
    if b.get("counter_id"):
        today = datetime.now(timezone.utc).date().isoformat()
        await db.stock_entries.update_one(
            {"counter_id": b["counter_id"], "entry_date": today},
            {"$inc": {"issued": b.get("num_persons", 1)}},
            upsert=True,
        )
    await audit(current, "print", "booking", bid)
    return {"ok": True, "printed_at": now_iso()}


@api.post("/bookings/{bid}/cancel")
async def cancel_booking(bid: str, current: dict = Depends(require_roles("manager", "admin", "super_admin"))):
    r = await db.bookings.update_one({"id": bid}, {"$set": {"cancelled": True, "status": "cancelled"}})
    if r.matched_count == 0:
        raise HTTPException(status_code=404, detail="Booking not found")
    await audit(current, "cancel", "booking", bid)
    return {"ok": True}


@api.get("/bookings/{bid}/wristband")
async def wristband_data(bid: str, current: dict = Depends(get_current_user)):
    b = await db.bookings.find_one({"$or": [{"id": bid}, {"transaction_id": bid}]}, {"_id": 0})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    counter = await db.counters.find_one({"id": b.get("counter_id")}, {"_id": 0}) if b.get("counter_id") else None
    slot = await db.slots.find_one({"id": b.get("slot_id")}, {"_id": 0}) if b.get("slot_id") else None
    branding_doc = await db.settings.find_one({"key": "branding"}, {"_id": 0}) or {}
    return {
        "booking": b,
        "counter_name": (counter or {}).get("name", "General"),
        "slot_time": (slot or {}).get("time", ""),
        "temple_name": branding_doc.get("temple_name") or TEMPLE_NAME,
        "logo_url": branding_doc.get("logo_url") or "/logo512.png",
        "qr_png_base64": qr_png_base64(b["qr_data"]),
        "serial": b["transaction_id"],
    }


# ============================================================
# REPRINT APPROVAL
# ============================================================
@api.post("/reprints")
async def request_reprint(body: ReprintRequest, current: dict = Depends(require_roles("counter_operator", "admin", "super_admin"))):
    b = await db.bookings.find_one({"id": body.booking_id})
    if not b:
        raise HTTPException(status_code=404, detail="Booking not found")
    doc = {
        "id": new_id(),
        "booking_id": body.booking_id,
        "transaction_id": b["transaction_id"],
        "reason": body.reason,
        "requested_by": current["id"],
        "requested_by_name": current.get("name"),
        "status": "pending",
        "created_at": now_iso(),
    }
    await db.reprints.insert_one(dict(doc))
    await audit(current, "request_reprint", "reprint", doc["id"])
    doc.pop("_id", None)
    return doc


@api.get("/reprints")
async def list_reprints(status: Optional[str] = None, current: dict = Depends(require_roles("manager", "admin", "super_admin"))):
    q = {"status": status} if status else {}
    return await db.reprints.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/reprints/{rid}/action")
async def act_reprint(rid: str, body: ApprovalAction, current: dict = Depends(require_roles("manager", "admin", "super_admin"))):
    r = await db.reprints.find_one({"id": rid})
    if not r:
        raise HTTPException(status_code=404, detail="Not found")
    status = "approved" if body.action == "approve" else "rejected"
    await db.reprints.update_one(
        {"id": rid},
        {"$set": {"status": status, "approved_by": current["id"], "approved_by_name": current.get("name"), "remarks": body.remarks or "", "decided_at": now_iso()}},
    )
    if status == "approved":
        await db.bookings.update_one({"id": r["booking_id"]}, {"$inc": {"reprint_count": 1}})
    await audit(current, f"reprint_{status}", "reprint", rid)
    return {"ok": True}


# ============================================================
# PROTOCOL REQUESTS
# ============================================================
@api.post("/protocol-requests")
async def create_protocol(body: ProtocolRequest, current: dict = Depends(require_roles("protocol_officer", "admin", "super_admin"))):
    mobile = _validate_mobile(body.mobile)
    doc = {
        "id": new_id(),
        **body.model_dump(),
        "mobile": mobile,
        "officer_id": current["id"],
        "officer_name": current.get("name"),
        "status": "pending",
        "created_at": now_iso(),
    }
    await db.protocol_requests.insert_one(dict(doc))
    await audit(current, "create", "protocol_request", doc["id"])
    doc.pop("_id", None)
    return doc


@api.get("/protocol-requests")
async def list_protocol(status: Optional[str] = None, current: dict = Depends(get_current_user)):
    q = {}
    if current["role"] == "protocol_officer":
        q["officer_id"] = current["id"]
    if status:
        q["status"] = status
    return await db.protocol_requests.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/protocol-requests/{pid}/action")
async def act_protocol(pid: str, body: ApprovalAction, current: dict = Depends(require_roles("manager", "admin", "super_admin"))):
    p = await db.protocol_requests.find_one({"id": pid})
    if not p:
        raise HTTPException(status_code=404, detail="Not found")
    status = "approved" if body.action == "approve" else "rejected"
    await db.protocol_requests.update_one(
        {"id": pid},
        {"$set": {"status": status, "manager_id": current["id"], "manager_name": current.get("name"), "remarks": body.remarks or "", "decided_at": now_iso()}},
    )
    # On approval, create booking (PENDING payment — to be collected at counter)
    if status == "approved":
        txn = await next_transaction_id()
        journey_type = p.get("journey_type") or "protocol"
        color = await _get_wristband_color(journey_type)
        num_persons = int(p.get("num_persons", 1) or 1)
        amount, base_amount, gst_amount = await _get_fare(journey_type, num_persons)
        doc = {
            "id": new_id(),
            "transaction_id": txn,
            "devotee_id": None,
            "devotee_name": p["devotee_name"],
            "devotee_mobile": p["mobile"],
            "journey_date": p["journey_date"],
            "slot_id": p.get("slot_id"),
            "journey_type": journey_type,
            "num_persons": num_persons,
            "amount": amount,
            "base_amount": base_amount,
            "gst_amount": gst_amount,
            "payment_mode": "counter",
            "payment_status": "paid" if amount == 0 else "pending",
            "source": "protocol",
            "counter_id": None,
            "wristband_color": (color or {}).get("hex", "#D00000"),
            "wristband_color_name": (color or {}).get("name", "Red"),
            "qr_data": txn,
            "status": "paid" if amount == 0 else "pending",
            "printed_at": None,
            "up_verified_at": None,
            "down_verified_at": None,
            "reprint_count": 0,
            "cancelled": False,
            "created_by": current["id"],
            "protocol_request_id": pid,
            "created_at": now_iso(),
        }
        await db.bookings.insert_one(dict(doc))
        payment_note = "No charge — collect wristband at Protocol counter." if amount == 0 else f"Please pay ₹{amount} at Protocol counter to collect wristband."
        await notify_whatsapp(p["mobile"], f"Protocol booking approved. Txn: {txn}. {payment_note}", {"txn": txn})
    else:
        await notify_whatsapp(p["mobile"], f"Sorry, your protocol request was rejected. Remarks: {body.remarks or ''}")
    await audit(current, f"protocol_{status}", "protocol_request", pid)
    return {"ok": True}


# ============================================================
# QR VERIFICATION - Driver App
# ============================================================
@api.post("/qr/verify")
async def qr_verify(body: QrScanRequest, current: dict = Depends(require_roles("driver", "admin", "super_admin"))):
    qr_data = body.qr_data.strip()
    b = await db.bookings.find_one({"$or": [{"qr_data": qr_data}, {"transaction_id": qr_data}]}, {"_id": 0})
    if not b:
        return {"valid": False, "reason": "QR not found", "booking": None}
    if b.get("cancelled"):
        return {"valid": False, "reason": "Booking cancelled", "booking": b}
    if b.get("status") == "pending":
        return {"valid": False, "reason": "Payment not collected", "booking": b}
    today = datetime.now(timezone.utc).date().isoformat()
    if b.get("journey_date") and b["journey_date"] != today and body.action == "boarding":
        # Allow but flag
        pass

    direction = body.direction or ("up" if not b.get("up_verified_at") else "down")

    if direction == "up" and b.get("up_verified_at"):
        return {"valid": False, "reason": "UP journey already used", "booking": b}
    if direction == "down" and b.get("down_verified_at"):
        return {"valid": False, "reason": "DOWN journey already used", "booking": b}
    if direction == "down" and b["journey_type"] == "up":
        return {"valid": False, "reason": "This ticket is for UP only", "booking": b}
    if direction == "up" and b["journey_type"] == "down":
        return {"valid": False, "reason": "This ticket is for DOWN only", "booking": b}

    stamp = now_iso()
    field = "up_verified_at" if direction == "up" else "down_verified_at"
    await db.bookings.update_one({"id": b["id"]}, {"$set": {field: stamp, "last_scan_by": current["id"]}})
    trip_doc = {
        "id": new_id(),
        "booking_id": b["id"],
        "transaction_id": b["transaction_id"],
        "driver_id": current["id"],
        "driver_name": current.get("name"),
        "vehicle_id": body.vehicle_id or current.get("vehicle_id"),
        "direction": direction,
        "action": body.action,
        "scanned_at": stamp,
    }
    await db.trip_logs.insert_one(dict(trip_doc))
    await audit(current, f"qr_verify_{direction}", "booking", b["id"])
    b[field] = stamp
    return {"valid": True, "direction": direction, "booking": b}


@api.get("/qr/trips/me")
async def my_trips(current: dict = Depends(require_roles("driver"))):
    return await db.trip_logs.find({"driver_id": current["id"]}, {"_id": 0}).sort("scanned_at", -1).limit(200).to_list(200)


# ============================================================
# STOCK
# ============================================================
@api.post("/stock")
async def add_stock(body: StockEntry, current: dict = Depends(require_roles("counter_operator", "admin", "super_admin"))):
    filt = {"counter_id": body.counter_id, "entry_date": body.entry_date}
    existing = await db.stock_entries.find_one(filt)
    if existing:
        eid = existing.get("id") or new_id()
        await db.stock_entries.update_one(
            filt,
            {
                "$inc": {"opening": body.opening, "damaged": body.damaged, "returned": body.returned},
                "$setOnInsert": {"id": eid, "created_at": now_iso()},
            },
            upsert=True,
        )
        await audit(current, "update", "stock", eid)
        return {"ok": True, "id": eid}
    doc = {"id": new_id(), **body.model_dump(), "created_by": current["id"], "created_at": now_iso()}
    await db.stock_entries.insert_one(dict(doc))
    await audit(current, "create", "stock", doc["id"])
    doc.pop("_id", None)
    return doc


@api.get("/stock")
async def list_stock(counter_id: Optional[str] = None, entry_date: Optional[str] = None, current: dict = Depends(require_roles(*ALL_STAFF_ROLES))):
    q = {}
    if counter_id:
        q["counter_id"] = counter_id
    if entry_date:
        q["entry_date"] = entry_date
    items = await db.stock_entries.find(q, {"_id": 0}).sort("entry_date", -1).to_list(500)
    for s in items:
        s["balance"] = s.get("opening", 0) + s.get("returned", 0) - s.get("issued", 0) - s.get("damaged", 0)
    return items


# ============================================================
# CASH COLLECTION (DCR)
# ============================================================
@api.get("/dcr/auto")
async def compute_dcr(
    counter_id: str,
    date: Optional[str] = None,
    shift_id: Optional[str] = None,
    current: dict = Depends(require_roles(*ALL_STAFF_ROLES)),
):
    """Compute DCR breakdown automatically from paid bookings for a counter+date+shift."""
    query_date = date or datetime.now(timezone.utc).date().isoformat()

    # If shift_id supplied, restrict to shift time window (based on created_at parts of the day)
    shift = None
    if shift_id:
        shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0})

    q = {"counter_id": counter_id, "payment_status": "paid", "cancelled": {"$ne": True}}
    # Filter by created_at date (issuance date). Also include journey_date match as fallback for pre-print collections.
    q["$or"] = [
        {"created_at": {"$regex": f"^{query_date}"}},
        {"journey_date": query_date},
    ]

    breakdown = {"cash": 0.0, "upi": 0.0, "card": 0.0, "online": 0.0}
    booking_count = 0
    persons = 0
    async for b in db.bookings.find(q, {"payment_mode": 1, "amount": 1, "num_persons": 1}):
        mode = (b.get("payment_mode") or "cash").lower()
        if mode not in breakdown:
            mode = "cash"
        breakdown[mode] += float(b.get("amount", 0) or 0)
        booking_count += 1
        persons += int(b.get("num_persons", 0) or 0)

    total = sum(breakdown.values())
    return {
        "counter_id": counter_id,
        "date": query_date,
        "shift_id": shift_id,
        "shift_name": (shift or {}).get("name"),
        "bookings": booking_count,
        "persons": persons,
        "cash": breakdown["cash"],
        "upi": breakdown["upi"],
        "card": breakdown["card"],
        "online": breakdown["online"],
        "expected_total": total,
        "computed_at": now_iso(),
    }


@api.post("/dcr/auto-close")
async def auto_close_shift(
    counter_id: str,
    date: Optional[str] = None,
    shift_id: Optional[str] = None,
    remarks: Optional[str] = "",
    current: dict = Depends(require_roles("counter_operator", "admin", "super_admin")),
):
    """Compute and persist DCR in one shot. Idempotent per (counter, date, shift)."""
    computed = await compute_dcr(counter_id=counter_id, date=date, shift_id=shift_id, current=current)

    filt = {"counter_id": counter_id, "date": computed["date"], "shift_id": shift_id, "auto": True}
    doc = {
        **filt,
        "id": new_id(),
        "cash": computed["cash"],
        "upi": computed["upi"],
        "card": computed["card"],
        "online": computed["online"],
        "total": computed["expected_total"],
        "expected_total": computed["expected_total"],
        "difference": 0.0,
        "bookings": computed["bookings"],
        "persons": computed["persons"],
        "remarks": remarks or "",
        "operator_id": current["id"],
        "operator_name": current.get("name"),
        "created_at": now_iso(),
    }
    # Upsert
    existing = await db.cash_collections.find_one(filt)
    if existing:
        await db.cash_collections.update_one(filt, {"$set": {k: v for k, v in doc.items() if k != "id"}})
        doc["id"] = existing.get("id", doc["id"])
    else:
        await db.cash_collections.insert_one(dict(doc))
    await audit(current, "auto_dcr_close", "cash_collection", doc["id"], {"total": doc["total"]})
    doc.pop("_id", None)
    return doc


@api.post("/dcr")
async def submit_dcr(body: CashCollection, current: dict = Depends(require_roles("counter_operator", "admin", "super_admin"))):
    total = body.cash + body.upi + body.card + body.online
    diff = total - body.expected_total
    doc = {
        "id": new_id(),
        **body.model_dump(),
        "total": total,
        "difference": diff,
        "auto": False,
        "operator_id": current["id"],
        "operator_name": current.get("name"),
        "created_at": now_iso(),
    }
    await db.cash_collections.insert_one(dict(doc))
    await audit(current, "submit_dcr", "cash_collection", doc["id"])
    doc.pop("_id", None)
    return doc


@api.get("/dcr")
async def list_dcr(counter_id: Optional[str] = None, date: Optional[str] = None, current: dict = Depends(require_roles(*ALL_STAFF_ROLES))):
    q = {}
    if counter_id:
        q["counter_id"] = counter_id
    if date:
        q["date"] = date
    return await db.cash_collections.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


# ============================================================
# BACKUP & RESTORE
# ============================================================
BACKUP_COLLECTIONS = [
    "users", "devotees", "counters", "slots", "shifts", "vehicles", "routes",
    "wristband_colors", "fares", "quotas", "bookings", "reprints",
    "protocol_requests", "stock_entries", "cash_collections",
    "cms_pages", "announcements", "news", "faqs", "banners", "gallery",
    "trip_logs", "whatsapp_log", "audit_logs",
]


@api.get("/system/backup")
async def system_backup(current: dict = Depends(require_roles("super_admin"))):
    """Export all collections as JSON. Passwords remain bcrypt-hashed."""
    out = {"generated_at": now_iso(), "temple": TEMPLE_NAME, "collections": {}}
    for c in BACKUP_COLLECTIONS:
        items = await db[c].find({}, {"_id": 0}).to_list(100000)
        out["collections"][c] = items
    await audit(current, "backup", "system", "", {"collections": len(BACKUP_COLLECTIONS)})
    return out


class RestorePayload(BaseModel):
    collections: dict
    wipe: bool = False


@api.post("/system/restore")
async def system_restore(body: RestorePayload, current: dict = Depends(require_roles("super_admin"))):
    """Restore from a backup JSON. If wipe=true, existing docs are removed first (per collection)."""
    counts = {}
    for c, items in body.collections.items():
        if c not in BACKUP_COLLECTIONS or not isinstance(items, list):
            continue
        if body.wipe:
            await db[c].delete_many({})
        if items:
            # Upsert by id when possible
            for item in items:
                if "id" in item:
                    await db[c].update_one({"id": item["id"]}, {"$set": item}, upsert=True)
                else:
                    await db[c].insert_one(item)
        counts[c] = len(items)
    await audit(current, "restore", "system", "", {"counts": counts, "wipe": body.wipe})
    return {"ok": True, "restored": counts}


@api.post("/system/mongodump")
async def system_mongodump(current: dict = Depends(require_roles("super_admin"))):
    """Trigger a mongodump into /app/backend/backups/<timestamp>/. Returns file path."""
    import subprocess
    from datetime import datetime as _dt
    stamp = _dt.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    out_dir = Path("/app/backend/backups") / stamp
    out_dir.mkdir(parents=True, exist_ok=True)
    try:
        proc = subprocess.run(
            ["mongodump", "--uri", os.environ["MONGO_URL"], "--db", os.environ["DB_NAME"], "--out", str(out_dir)],
            capture_output=True, text=True, timeout=120,
        )
        ok = proc.returncode == 0
        await audit(current, "mongodump", "system", str(out_dir), {"ok": ok})
        return {"ok": ok, "path": str(out_dir), "stdout": proc.stdout[-500:], "stderr": proc.stderr[-500:]}
    except FileNotFoundError:
        return {"ok": False, "error": "mongodump binary not installed on server"}


@api.get("/system/backups")
async def list_backups(current: dict = Depends(require_roles("super_admin"))):
    base = Path("/app/backend/backups")
    if not base.exists():
        return []
    return sorted([{"name": p.name, "path": str(p)} for p in base.iterdir() if p.is_dir()], key=lambda x: x["name"], reverse=True)


# ------------ SQL / SQLite export ------------
async def _collect_export_data() -> dict:
    out = {}
    for c in BACKUP_COLLECTIONS:
        items = await db[c].find({}, {"_id": 0}).to_list(100000)
        out[c] = items
    return out


def _sql_escape(v):
    """Escape a Python value to a SQL literal (dialect-neutral for SQLite / Azure SQL Server)."""
    import json as _json
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, (dict, list)):
        v = _json.dumps(v, ensure_ascii=False)
    s = str(v).replace("'", "''")
    return f"N'{s}'"


def _sql_column_type(sample_val):
    """Infer a column type from a sample value. Uses NVARCHAR(MAX) for strings (Azure SQL compatible)."""
    if isinstance(sample_val, bool):
        return "BIT"
    if isinstance(sample_val, int):
        return "BIGINT"
    if isinstance(sample_val, float):
        return "FLOAT"
    return "NVARCHAR(MAX)"


def _build_sql_dump(all_data: dict) -> str:
    """Generate a CREATE TABLE + INSERT script compatible with Azure SQL Server (T-SQL)."""
    import json as _json
    parts = [
        "-- Battery Vehicle Wristband ERP — SQL dump (Azure SQL Server / T-SQL)",
        f"-- Generated: {now_iso()}",
        "-- Restore hint: run each block in Azure Data Studio / SSMS against a fresh database.",
        "",
    ]
    for coll_name, rows in all_data.items():
        # Collect union of keys across all rows so schema is consistent.
        keys = []
        seen = set()
        samples = {}
        for row in rows:
            for k, v in row.items():
                if k not in seen:
                    seen.add(k); keys.append(k); samples[k] = v
                elif samples.get(k) is None and v is not None:
                    samples[k] = v
        if not keys:
            keys = ["id"]; samples = {"id": ""}

        col_defs = ", ".join(f"[{k}] {_sql_column_type(samples.get(k))}" for k in keys)
        parts.append(f"IF OBJECT_ID('dbo.{coll_name}', 'U') IS NOT NULL DROP TABLE dbo.{coll_name};")
        parts.append(f"CREATE TABLE dbo.{coll_name} ({col_defs});")

        for row in rows:
            cols = ", ".join(f"[{k}]" for k in keys)
            vals = ", ".join(_sql_escape(row.get(k)) for k in keys)
            parts.append(f"INSERT INTO dbo.{coll_name} ({cols}) VALUES ({vals});")
        parts.append("GO")
        parts.append("")
    return "\n".join(parts)


def _build_sqlite_db(all_data: dict) -> bytes:
    """Generate a portable SQLite database file (bytes) — openable in DB Browser for SQLite."""
    import sqlite3, tempfile, json as _json
    tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    tmp_path = tmp.name
    tmp.close()
    try:
        con = sqlite3.connect(tmp_path)
        cur = con.cursor()
        for coll_name, rows in all_data.items():
            keys = []
            seen = set()
            for row in rows:
                for k in row.keys():
                    if k not in seen:
                        seen.add(k); keys.append(k)
            if not keys:
                keys = ["id"]
            col_defs = ", ".join(f'"{k}" TEXT' for k in keys)
            cur.execute(f'DROP TABLE IF EXISTS "{coll_name}"')
            cur.execute(f'CREATE TABLE "{coll_name}" ({col_defs})')
            for row in rows:
                vals = []
                for k in keys:
                    v = row.get(k)
                    if v is None:
                        vals.append(None)
                    elif isinstance(v, (dict, list)):
                        vals.append(_json.dumps(v, ensure_ascii=False))
                    elif isinstance(v, bool):
                        vals.append("1" if v else "0")
                    else:
                        vals.append(str(v))
                placeholders = ",".join("?" for _ in keys)
                col_ident = ",".join(f'"{k}"' for k in keys)
                cur.execute(f'INSERT INTO "{coll_name}" ({col_ident}) VALUES ({placeholders})', vals)
        con.commit()
        con.close()
        with open(tmp_path, "rb") as f:
            return f.read()
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


@api.get("/system/export.sql")
async def export_sql_dump(current: dict = Depends(require_roles("super_admin"))):
    """Download an Azure SQL Server-compatible .sql dump of all business data."""
    all_data = await _collect_export_data()
    sql_text = _build_sql_dump(all_data)
    await audit(current, "export_sql", "system", "", {"tables": len(all_data)})
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    return Response(
        content=sql_text,
        media_type="application/sql",
        headers={"Content-Disposition": f'attachment; filename="temple_erp_{stamp}.sql"'},
    )


@api.get("/system/export.db")
async def export_sqlite_db(current: dict = Depends(require_roles("super_admin"))):
    """Download a portable SQLite (.db) snapshot of all business data."""
    all_data = await _collect_export_data()
    blob = _build_sqlite_db(all_data)
    await audit(current, "export_sqlite", "system", "", {"tables": len(all_data), "bytes": len(blob)})
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    return Response(
        content=blob,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="temple_erp_{stamp}.db"'},
    )


@api.get("/dcr/detail")
async def dcr_detail(
    counter_id: str,
    date: Optional[str] = None,
    shift_id: Optional[str] = None,
    current: dict = Depends(require_roles(*ALL_STAFF_ROLES)),
):
    """Line-item detail for the DCR PDF — one row per paid booking + operator/shift/counter metadata."""
    query_date = date or datetime.now(timezone.utc).date().isoformat()
    q = {"counter_id": counter_id, "payment_status": "paid", "cancelled": {"$ne": True}}
    q["$or"] = [{"created_at": {"$regex": f"^{query_date}"}}, {"journey_date": query_date}]
    items = await db.bookings.find(q, {"_id": 0}).sort("created_at", 1).to_list(2000)

    counter = await db.counters.find_one({"id": counter_id}, {"_id": 0}) or {}
    shift = await db.shifts.find_one({"id": shift_id}, {"_id": 0}) if shift_id else None
    computed = await compute_dcr(counter_id=counter_id, date=query_date, shift_id=shift_id, current=current)

    return {
        "computed": computed,
        "counter": counter,
        "shift": shift,
        "cashier": {"name": current.get("name"), "email": current.get("email"), "phone": current.get("phone")},
        "date": query_date,
        "temple_name": TEMPLE_NAME,
        "generated_at": now_iso(),
        "bookings": items,
    }


# ============================================================
# ABSTRACT REPORT (by journey type, date range)
# ============================================================
@api.get("/reports/abstract")
async def abstract_report(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    journey_type: Optional[str] = None,
    counter_id: Optional[str] = None,
    current: dict = Depends(require_roles(*ALL_STAFF_ROLES)),
):
    q = {"cancelled": {"$ne": True}}
    if date_from and date_to:
        q["journey_date"] = {"$gte": date_from, "$lte": date_to}
    elif date_from:
        q["journey_date"] = date_from
    if journey_type:
        q["journey_type"] = journey_type
    if counter_id:
        q["counter_id"] = counter_id

    by_type = {}
    by_counter = {}
    by_date = {}
    by_payment = {}
    total_bookings = 0
    total_persons = 0
    total_amount = 0.0
    async for b in db.bookings.find(q, {"journey_type": 1, "counter_id": 1, "journey_date": 1, "payment_mode": 1, "num_persons": 1, "amount": 1, "payment_status": 1, "wristband_color_name": 1, "wristband_color": 1}):
        total_bookings += 1
        n = int(b.get("num_persons", 0) or 0)
        amt = float(b.get("amount", 0) or 0) if b.get("payment_status") == "paid" else 0
        total_persons += n
        total_amount += amt

        t = b.get("journey_type", "unknown")
        by_type.setdefault(t, {"count": 0, "persons": 0, "amount": 0.0, "color": b.get("wristband_color"), "color_name": b.get("wristband_color_name")})
        by_type[t]["count"] += 1
        by_type[t]["persons"] += n
        by_type[t]["amount"] += amt

        c = b.get("counter_id") or "unknown"
        by_counter.setdefault(c, {"count": 0, "persons": 0, "amount": 0.0})
        by_counter[c]["count"] += 1
        by_counter[c]["persons"] += n
        by_counter[c]["amount"] += amt

        d = b.get("journey_date") or "unknown"
        by_date.setdefault(d, {"count": 0, "persons": 0, "amount": 0.0})
        by_date[d]["count"] += 1
        by_date[d]["persons"] += n
        by_date[d]["amount"] += amt

        m = (b.get("payment_mode") or "unknown").lower()
        by_payment.setdefault(m, {"count": 0, "amount": 0.0})
        by_payment[m]["count"] += 1
        by_payment[m]["amount"] += amt

    # Enrich counters with names
    counter_map = {}
    async for c in db.counters.find({}, {"_id": 0, "id": 1, "code": 1, "name": 1}):
        counter_map[c["id"]] = c
    by_counter_named = {}
    for cid, v in by_counter.items():
        c = counter_map.get(cid, {})
        label = c.get("code") or cid[:8]
        by_counter_named[label] = {**v, "counter_id": cid, "counter_name": c.get("name") or cid}

    return {
        "filters": {"date_from": date_from, "date_to": date_to, "journey_type": journey_type, "counter_id": counter_id},
        "totals": {"bookings": total_bookings, "persons": total_persons, "amount": total_amount},
        "by_journey_type": by_type,
        "by_counter": by_counter_named,
        "by_date": dict(sorted(by_date.items())),
        "by_payment_mode": by_payment,
        "temple_name": TEMPLE_NAME,
        "generated_at": now_iso(),
        "generated_by": {"name": current.get("name"), "role": current.get("role")},
    }


# ============================================================
# BRANDING (editable by super admin)
# ============================================================
class BrandingUpdate(BaseModel):
    temple_name: Optional[str] = None
    tagline: Optional[str] = None
    logo_url: Optional[str] = None
    primary_color: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    address: Optional[str] = None
    hero_image_url: Optional[str] = None
    hero_title: Optional[str] = None
    hero_subtitle: Optional[str] = None
    footer_description: Optional[str] = None
    footer_copyright: Optional[str] = None
    wristband_logo_size: Optional[int] = Field(default=None, ge=8, le=28)
    wristband_temple_name_size: Optional[int] = Field(default=None, ge=7, le=18)
    wristband_devotee_font_size: Optional[int] = Field(default=None, ge=10, le=22)
    wristband_qr_size: Optional[int] = Field(default=None, ge=50, le=110)
    wristband_qr_position: Optional[str] = Field(default=None, pattern="^(left|right)$")
    wristband_color_strip_width: Optional[int] = Field(default=None, ge=6, le=48)


@api.get("/branding")
async def get_branding():
    doc = await db.settings.find_one({"key": "branding"}, {"_id": 0}) or {}
    return {
        "temple_name": doc.get("temple_name") or TEMPLE_NAME,
        "tagline": doc.get("tagline") or "Battery Vehicle · Wristband ERP",
        "logo_url": doc.get("logo_url") or "/logo512.png",
        "primary_color": doc.get("primary_color") or "#D03D29",
        "contact_phone": doc.get("contact_phone") or "1800-000-000",
        "contact_email": doc.get("contact_email") or "info@temple.gov.in",
        "address": doc.get("address") or "Temple Administration Office",
        "hero_image_url": doc.get("hero_image_url") or "https://images.pexels.com/photos/22890480/pexels-photo-22890480.jpeg",
        "hero_title": doc.get("hero_title") or "Book your Battery Vehicle Wristband",
        "hero_subtitle": doc.get("hero_subtitle") or "Skip the queue with QR-verified wristband tickets. Instant WhatsApp confirmation, secure Aadhaar-verified booking, and dedicated counters for VIPs & Protocol.",
        "footer_description": doc.get("footer_description") or "Official Battery Vehicle booking portal. Enterprise ERP + CMS by Temple Administration.",
        "footer_copyright": doc.get("footer_copyright") or f"© {datetime.now(timezone.utc).year} Shri Mata Vaishno Devi Shrine Board · Battery Vehicle Wristband ERP",
        "wristband_logo_size": int(doc.get("wristband_logo_size") or 14),
        "wristband_temple_name_size": int(doc.get("wristband_temple_name_size") or 9),
        "wristband_devotee_font_size": int(doc.get("wristband_devotee_font_size") or 13),
        "wristband_qr_size": int(doc.get("wristband_qr_size") or 70),
        "wristband_qr_position": doc.get("wristband_qr_position") or "right",
        "wristband_color_strip_width": int(doc.get("wristband_color_strip_width") or 22),
    }


@api.put("/branding")
async def update_branding(body: BrandingUpdate, current: dict = Depends(require_roles("super_admin"))):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    update["updated_at"] = now_iso()
    await db.settings.update_one({"key": "branding"}, {"$set": {"key": "branding", **update}}, upsert=True)
    await audit(current, "update", "branding", "branding", update)
    return await get_branding()


# ============================================================
# DRIVER / VEHICLE TRIP REPORT
# ============================================================
@api.get("/reports/driver-trips")
async def driver_trip_report(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    driver_id: Optional[str] = None,
    vehicle_id: Optional[str] = None,
    current: dict = Depends(require_roles(*ALL_STAFF_ROLES)),
):
    """Aggregate trip scans by driver + vehicle + direction (UP/DOWN)."""
    q = {}
    if driver_id:
        q["driver_id"] = driver_id
    if vehicle_id:
        q["vehicle_id"] = vehicle_id
    if date_from and date_to:
        q["scanned_at"] = {"$gte": date_from, "$lte": f"{date_to}T23:59:59+00:00"}
    elif date_from:
        q["scanned_at"] = {"$regex": f"^{date_from}"}

    # aggregate
    per_driver = {}
    per_vehicle = {}
    total_up = 0
    total_down = 0
    async for t in db.trip_logs.find(q, {"_id": 0}):
        did = t.get("driver_id") or "unknown"
        vid = t.get("vehicle_id") or "unknown"
        dname = t.get("driver_name") or did[:8]
        direction = (t.get("direction") or "up").lower()

        # Look up num_persons from linked booking
        booking = await db.bookings.find_one({"id": t.get("booking_id")}, {"num_persons": 1}) if t.get("booking_id") else None
        pax = int((booking or {}).get("num_persons", 1))

        per_driver.setdefault(did, {"driver_id": did, "driver_name": dname, "up_trips": 0, "down_trips": 0, "up_pax": 0, "down_pax": 0, "total_trips": 0, "total_pax": 0})
        d = per_driver[did]
        d["total_trips"] += 1
        d["total_pax"] += pax
        if direction == "up":
            d["up_trips"] += 1
            d["up_pax"] += pax
            total_up += pax
        else:
            d["down_trips"] += 1
            d["down_pax"] += pax
            total_down += pax

        per_vehicle.setdefault(vid, {"vehicle_id": vid, "up_trips": 0, "down_trips": 0, "up_pax": 0, "down_pax": 0})
        v = per_vehicle[vid]
        if direction == "up":
            v["up_trips"] += 1
            v["up_pax"] += pax
        else:
            v["down_trips"] += 1
            v["down_pax"] += pax

    # Enrich vehicle codes
    vehicles = {v["id"]: v for v in await db.vehicles.find({}, {"_id": 0}).to_list(500)}
    for vid, v in per_vehicle.items():
        vv = vehicles.get(vid, {})
        v["vehicle_code"] = vv.get("code", vid[:8])

    return {
        "totals": {"up_pax": total_up, "down_pax": total_down, "total_pax": total_up + total_down},
        "per_driver": list(per_driver.values()),
        "per_vehicle": list(per_vehicle.values()),
        "generated_at": now_iso(),
        "filters": {"date_from": date_from, "date_to": date_to, "driver_id": driver_id, "vehicle_id": vehicle_id},
    }


# ============================================================
# REPORTS
# ============================================================
@api.get("/reports/summary")
async def report_summary(date_from: Optional[str] = None, date_to: Optional[str] = None, current: dict = Depends(require_roles(*ALL_STAFF_ROLES))):
    q = {}
    if date_from and date_to:
        q["journey_date"] = {"$gte": date_from, "$lte": date_to}
    elif date_from:
        q["journey_date"] = date_from

    total_bookings = await db.bookings.count_documents(q)
    paid = await db.bookings.count_documents({**q, "payment_status": "paid"})
    printed = await db.bookings.count_documents({**q, "status": "printed"})
    cancelled = await db.bookings.count_documents({**q, "cancelled": True})
    protocol_pending = await db.protocol_requests.count_documents({"status": "pending"})
    reprint_pending = await db.reprints.count_documents({"status": "pending"})
    total_collections = 0
    async for b in db.bookings.find({**q, "payment_status": "paid"}, {"amount": 1}):
        total_collections += float(b.get("amount", 0) or 0)

    # Journey-type breakdown
    types = {}
    async for b in db.bookings.find(q, {"journey_type": 1, "amount": 1, "num_persons": 1}):
        t = b.get("journey_type", "unknown")
        types.setdefault(t, {"count": 0, "amount": 0, "persons": 0})
        types[t]["count"] += 1
        types[t]["amount"] += float(b.get("amount", 0) or 0)
        types[t]["persons"] += int(b.get("num_persons", 0) or 0)

    return {
        "total_bookings": total_bookings,
        "paid_bookings": paid,
        "printed_bookings": printed,
        "cancelled": cancelled,
        "protocol_pending": protocol_pending,
        "reprint_pending": reprint_pending,
        "total_collections": total_collections,
        "by_journey_type": types,
    }


@api.get("/reports/bookings-by-date")
async def bookings_by_date(days: int = 7, current: dict = Depends(require_roles(*ALL_STAFF_ROLES))):
    today = datetime.now(timezone.utc).date()
    dates = [(today - timedelta(days=i)).isoformat() for i in range(days)]
    result = []
    for d in reversed(dates):
        count = await db.bookings.count_documents({"journey_date": d})
        amt = 0.0
        async for b in db.bookings.find({"journey_date": d, "payment_status": "paid"}, {"amount": 1}):
            amt += float(b.get("amount", 0) or 0)
        result.append({"date": d, "bookings": count, "amount": amt})
    return result


# ============================================================
# AUDIT LOGS
# ============================================================
@api.get("/audit-logs")
async def get_audit(limit: int = 200, current: dict = Depends(require_roles("super_admin", "admin"))):
    return await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)


# ============================================================
# WHATSAPP LOG / NOTIFICATIONS
# ============================================================
@api.get("/whatsapp/logs")
async def wa_logs(limit: int = 100, current: dict = Depends(require_roles("super_admin", "admin", "manager"))):
    return await db.whatsapp_log.find({}, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)


@api.get("/notifications")
async def notifs(current: dict = Depends(get_current_user)):
    if current["role"] == "devotee":
        return await db.whatsapp_log.find({"to": current.get("mobile")}, {"_id": 0}).sort("created_at", -1).to_list(50)
    return await db.whatsapp_log.find({}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)


# ============================================================
# CMS
# ============================================================
@api.get("/cms/pages/{slug}")
async def get_cms_page(slug: str):
    p = await db.cms_pages.find_one({"slug": slug}, {"_id": 0})
    if not p:
        return {"slug": slug, "title": slug.title(), "content": ""}
    return p


@api.put("/cms/pages/{slug}")
async def upsert_cms_page(slug: str, body: CmsPage, current: dict = Depends(require_roles("super_admin", "admin"))):
    body_dict = body.model_dump()
    body_dict["slug"] = slug
    body_dict["updated_at"] = now_iso()
    await db.cms_pages.update_one({"slug": slug}, {"$set": body_dict}, upsert=True)
    await audit(current, "update", "cms_page", slug)
    return {"ok": True}


_crud_router("announcements", "announcements", Announcement, roles=("super_admin", "admin"))
_crud_router("news", "news", NewsItem, roles=("super_admin", "admin"))
_crud_router("faqs", "faqs", Faq, roles=("super_admin", "admin"))
_crud_router("banners", "banners", Banner, roles=("super_admin", "admin"))
_crud_router("gallery", "gallery", GalleryItem, roles=("super_admin", "admin"))


# Public CMS endpoints
@api.get("/public/announcements")
async def pub_announcements():
    return await db.announcements.find({"active": True}, {"_id": 0}).sort("created_at", -1).to_list(50)


@api.get("/public/banners")
async def pub_banners():
    return await db.banners.find({"active": True}, {"_id": 0}).to_list(50)


@api.get("/public/news")
async def pub_news():
    return await db.news.find({"published": True}, {"_id": 0}).sort("created_at", -1).limit(20).to_list(20)


@api.get("/public/faqs")
async def pub_faqs():
    return await db.faqs.find({}, {"_id": 0}).sort("order", 1).to_list(100)


@api.get("/public/gallery")
async def pub_gallery():
    return await db.gallery.find({}, {"_id": 0}).limit(50).to_list(50)


@api.get("/public/temple-info")
async def public_temple_info():
    home = await db.cms_pages.find_one({"slug": "homepage"}, {"_id": 0}) or {}
    contact = await db.cms_pages.find_one({"slug": "contact"}, {"_id": 0}) or {}
    return {"temple_name": TEMPLE_NAME, "homepage": home, "contact": contact}


# ============================================================
# SEED
# ============================================================
async def _ensure_indexes():
    await db.users.create_index("email", unique=True)
    await db.devotees.create_index("mobile", unique=True)
    await db.bookings.create_index("transaction_id", unique=True)


async def _seed_users():
    seeds = [
        {"email": os.environ.get("SUPER_ADMIN_EMAIL", "admin@temple.gov.in"), "password": os.environ.get("SUPER_ADMIN_PASSWORD", "admin123"), "name": "Super Administrator", "role": "super_admin", "phone": "9999900001"},
        {"email": "admin.ops@temple.gov.in", "password": "admin123", "name": "Operations Admin", "role": "admin", "phone": "9999900002"},
        {"email": "counter1@temple.gov.in", "password": "counter123", "name": "Counter Operator 1", "role": "counter_operator", "phone": "9999900003"},
        {"email": "manager@temple.gov.in", "password": "manager123", "name": "Booking Manager", "role": "manager", "phone": "9999900004"},
        {"email": "driver1@temple.gov.in", "password": "driver123", "name": "Driver Ramesh", "role": "driver", "phone": "9999900005"},
        {"email": "protocol1@temple.gov.in", "password": "protocol123", "name": "Protocol Officer", "role": "protocol_officer", "phone": "9999900006"},
    ]
    for s in seeds:
        existing = await db.users.find_one({"email": s["email"]})
        if not existing:
            await db.users.insert_one({
                "id": new_id(), "email": s["email"], "password_hash": hash_password(s["password"]),
                "name": s["name"], "role": s["role"], "phone": s["phone"],
                "active": True, "created_at": now_iso(),
            })
        elif not verify_password(s["password"], existing.get("password_hash", "")):
            await db.users.update_one({"email": s["email"]}, {"$set": {"password_hash": hash_password(s["password"])}})

    # Auto-assign counter_id to counter operators and vehicle_id to drivers if missing
    first_counter = await db.counters.find_one({"code": "C1"}, {"id": 1})
    if first_counter:
        await db.users.update_one(
            {"email": "counter1@temple.gov.in", "$or": [{"counter_id": {"$exists": False}}, {"counter_id": None}, {"counter_id": ""}]},
            {"$set": {"counter_id": first_counter["id"]}},
        )
    first_vehicle = await db.vehicles.find_one({"code": "BV-001"}, {"id": 1})
    if first_vehicle:
        await db.users.update_one(
            {"email": "driver1@temple.gov.in", "$or": [{"vehicle_id": {"$exists": False}}, {"vehicle_id": None}, {"vehicle_id": ""}]},
            {"$set": {"vehicle_id": first_vehicle["id"]}},
        )


async def _seed_counters_and_slots():
    if await db.counters.count_documents({}) == 0:
        await db.counters.insert_many([
            {"id": new_id(), "name": "Counter 1 - Main Gate", "code": "C1", "type": "battery_vehicle", "active": True, "created_at": now_iso()},
            {"id": new_id(), "name": "Counter 2 - South Wing", "code": "C2", "type": "battery_vehicle", "active": True, "created_at": now_iso()},
            {"id": new_id(), "name": "VIP Counter", "code": "VIP", "type": "vip", "active": True, "created_at": now_iso()},
            {"id": new_id(), "name": "Protocol Counter", "code": "PROTO", "type": "protocol", "active": True, "created_at": now_iso()},
        ])
    if await db.slots.count_documents({}) == 0:
        times = ["06:00 AM", "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM"]
        await db.slots.insert_many([
            {"id": new_id(), "time": t, "capacity": 100, "active": True, "created_at": now_iso()} for t in times
        ])
    if await db.shifts.count_documents({}) == 0:
        await db.shifts.insert_many([
            {"id": new_id(), "name": "Morning", "start_time": "05:00 AM", "end_time": "01:00 PM", "active": True, "created_at": now_iso()},
            {"id": new_id(), "name": "Afternoon", "start_time": "01:00 PM", "end_time": "09:00 PM", "active": True, "created_at": now_iso()},
            {"id": new_id(), "name": "Night", "start_time": "09:00 PM", "end_time": "05:00 AM", "active": True, "created_at": now_iso()},
        ])


async def _seed_config():
    if await db.wristband_colors.count_documents({}) == 0:
        await db.wristband_colors.insert_many([
            {"id": new_id(), "name": "Green", "hex": "#2D6A4F", "journey_type": "up", "description": "Up Journey", "created_at": now_iso()},
            {"id": new_id(), "name": "Blue", "hex": "#0077B6", "journey_type": "down", "description": "Down Journey", "created_at": now_iso()},
            {"id": new_id(), "name": "Orange", "hex": "#F4A261", "journey_type": "up_down", "description": "Up & Down", "created_at": now_iso()},
            {"id": new_id(), "name": "Red", "hex": "#D00000", "journey_type": "protocol", "description": "Protocol", "created_at": now_iso()},
            {"id": new_id(), "name": "Yellow", "hex": "#FFD166", "journey_type": "vip", "description": "VIP", "created_at": now_iso()},
            {"id": new_id(), "name": "White", "hex": "#F8F9FA", "journey_type": "staff", "description": "Staff", "created_at": now_iso()},
            {"id": new_id(), "name": "Purple", "hex": "#7209B7", "journey_type": "emergency", "description": "Emergency", "created_at": now_iso()},
        ])
    # Fares — Vaishno Devi Battery Car actual pricing (Bhawan ↔ Ardhkuwari) + 18% GST
    FARE_DEFAULTS = [
        {"journey_type": "up", "amount": 325, "gst_percent": 18, "from_place": "Bhawan", "to_place": "Ardhkuwari", "label": "Bhawan → Ardhkuwari"},
        {"journey_type": "down", "amount": 475, "gst_percent": 18, "from_place": "Ardhkuwari", "to_place": "Bhawan", "label": "Ardhkuwari → Bhawan"},
        {"journey_type": "up_down", "amount": 800, "gst_percent": 18, "from_place": "Bhawan", "to_place": "Ardhkuwari (round trip)", "label": "Round Trip"},
        {"journey_type": "protocol", "amount": 0, "gst_percent": 0, "label": "Protocol / Complimentary"},
        {"journey_type": "vip", "amount": 1000, "gst_percent": 18, "label": "VIP"},
    ]
    for f in FARE_DEFAULTS:
        existing = await db.fares.find_one({"journey_type": f["journey_type"]})
        if not existing:
            await db.fares.insert_one({"id": new_id(), **f, "created_at": now_iso()})
        else:
            # Migrate legacy amounts + force protocol=0 (complimentary rule)
            update_fields = {k: v for k, v in f.items() if k not in existing or existing.get(k) in (None, "")}
            legacy_amounts = {50, 90, 200}
            if float(existing.get("amount", 0)) in legacy_amounts or (
                f["journey_type"] == "protocol" and float(existing.get("amount", 0)) != 0
            ):
                update_fields["amount"] = f["amount"]
                update_fields["gst_percent"] = f["gst_percent"]
            if update_fields:
                await db.fares.update_one({"id": existing["id"]}, {"$set": update_fields})
    if await db.routes.count_documents({}) == 0:
        await db.routes.insert_one({"id": new_id(), "name": "Main Route", "from_place": "Base Camp", "to_place": "Temple Top", "distance_km": 4.5, "created_at": now_iso()})
    if await db.vehicles.count_documents({}) == 0:
        await db.vehicles.insert_many([
            {"id": new_id(), "code": f"BV-{i:03d}", "capacity": 8, "active": True, "created_at": now_iso()} for i in range(1, 11)
        ])


async def _seed_cms():
    default_pages = {
        "homepage": {"title": f"Welcome to {TEMPLE_NAME}", "content": "Book your Battery Vehicle wristband online for a seamless darshan experience."},
        "terms": {"title": "Terms & Conditions", "content": "1. Wristbands are non-transferable.\n2. Journey date and slot cannot be changed after printing.\n3. Cancellations must be made 12 hours in advance."},
        "privacy": {"title": "Privacy Policy", "content": "We collect Aadhaar & mobile solely for verification. Data is protected under IT Act 2000."},
        "contact": {"title": "Contact", "content": "Helpline: 1800-000-000\nEmail: info@temple.gov.in\nAddress: Temple Administration Office"},
    }
    for slug, p in default_pages.items():
        if not await db.cms_pages.find_one({"slug": slug}):
            await db.cms_pages.insert_one({"slug": slug, **p, "updated_at": now_iso()})

    if await db.faqs.count_documents({}) == 0:
        await db.faqs.insert_many([
            {"id": new_id(), "question": "How do I book a Battery Vehicle?", "answer": "Register with your mobile OTP, complete Aadhaar verification, select slot & pay online.", "order": 1, "created_at": now_iso()},
            {"id": new_id(), "question": "Can I cancel my booking?", "answer": "Yes, up to 12 hours before the journey. Refunds are processed within 5 working days.", "order": 2, "created_at": now_iso()},
            {"id": new_id(), "question": "Are children charged separately?", "answer": "Children below 5 years travel free with a paying adult.", "order": 3, "created_at": now_iso()},
        ])

    if await db.announcements.count_documents({}) == 0:
        await db.announcements.insert_one({
            "id": new_id(), "title": "New Online Booking Portal Live!",
            "body": "You can now book Battery Vehicle wristbands online with WhatsApp confirmation.",
            "active": True, "created_at": now_iso(),
        })


async def seed():
    """Seed initial users, config, and CMS if empty."""
    await _ensure_indexes()
    await _seed_counters_and_slots()
    await _seed_config()
    await _seed_users()  # after counters+vehicles so we can link counter_id/vehicle_id
    await _seed_cms()


@app.on_event("startup")
async def startup():
    await seed()
    logger.info("Seed complete")


@app.on_event("shutdown")
async def shutdown():
    db_close()


app.include_router(api)

# CORS: when using cookies (withCredentials), origins MUST NOT be "*".
# We reflect the request origin if CORS_ORIGINS="*", otherwise use the configured list.
_cors_env = os.environ.get("CORS_ORIGINS", "*").strip()
if _cors_env == "*":
    app.add_middleware(
        CORSMiddleware,
        allow_credentials=True,
        allow_origin_regex=".*",
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_credentials=True,
        allow_origins=_cors_env.split(","),
        allow_methods=["*"],
        allow_headers=["*"],
    )
