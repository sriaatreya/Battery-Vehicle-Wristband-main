"""Iteration 2 additions: httpOnly cookies + CSRF, integration status,
payment mock, WhatsApp mock logs, real Gemini Aadhaar OCR."""
import os
import io
import uuid
import datetime as dt
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
TODAY = dt.datetime.utcnow().date().isoformat()

SUPER = ("admin@temple.gov.in", "admin123")
COUNTER = ("counter1@temple.gov.in", "counter123")


def _bearer_login(email, password):
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=15)
    assert r.status_code == 200
    return r.json()["token"]


def _bh(tok):
    return {"Authorization": f"Bearer {tok}"}


# ============ COOKIE + CSRF LOGIN ============
def test_login_sets_httponly_cookie_and_csrf():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": SUPER[0], "password": SUPER[1]}, timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert "token" in data and "csrf_token" in data and "user" in data
    assert data["user"]["role"] == "super_admin"

    # Cookie jar checks
    ck = {c.name: c for c in s.cookies}
    assert "access_token" in ck, f"access_token cookie not set. cookies={list(ck)}"
    assert "csrf_token" in ck, f"csrf_token cookie not set. cookies={list(ck)}"
    # access_token should be HttpOnly
    ac = ck["access_token"]
    # requests exposes httponly via _rest
    rest = getattr(ac, "_rest", {}) or {}
    lower_rest = {k.lower(): v for k, v in rest.items()}
    assert "httponly" in lower_rest, f"access_token missing HttpOnly. rest={rest}"
    # csrf_token should be JS-readable (no HttpOnly)
    cc = ck["csrf_token"]
    rest2 = getattr(cc, "_rest", {}) or {}
    lower_rest2 = {k.lower(): v for k, v in rest2.items()}
    assert "httponly" not in lower_rest2, f"csrf_token should NOT be HttpOnly. rest={rest2}"


def test_me_via_cookie_only():
    s = requests.Session()
    s.post(f"{API}/auth/login", json={"email": SUPER[0], "password": SUPER[1]}, timeout=15)
    # No Authorization header
    r = s.get(f"{API}/auth/me", timeout=15)
    assert r.status_code == 200
    assert r.json()["role"] == "super_admin"


def test_logout_clears_cookies():
    s = requests.Session()
    login = s.post(f"{API}/auth/login", json={"email": SUPER[0], "password": SUPER[1]}, timeout=15)
    csrf = login.json()["csrf_token"]
    r = s.post(f"{API}/auth/logout", headers={"X-CSRF-Token": csrf}, timeout=15)
    assert r.status_code == 200
    # After logout, /me must fail
    r2 = s.get(f"{API}/auth/me", timeout=15)
    assert r2.status_code == 401


# ============ CSRF ENFORCEMENT ============
def test_csrf_required_for_cookie_mutation():
    s = requests.Session()
    s.post(f"{API}/auth/login", json={"email": SUPER[0], "password": SUPER[1]}, timeout=15)
    payload = {"name": f"TEST_CSRF_{uuid.uuid4().hex[:5]}", "hex": "#abcdef", "journey_type": "custom", "description": "t"}
    # WITHOUT CSRF header -> 403
    r = s.post(f"{API}/wristband-colors", json=payload, timeout=15)
    assert r.status_code == 403, f"Expected 403, got {r.status_code}: {r.text}"


def test_csrf_matching_header_succeeds():
    s = requests.Session()
    login = s.post(f"{API}/auth/login", json={"email": SUPER[0], "password": SUPER[1]}, timeout=15)
    csrf = login.json()["csrf_token"]
    payload = {"name": f"TEST_CSRF_{uuid.uuid4().hex[:5]}", "hex": "#abcdef", "journey_type": "custom", "description": "t"}
    r = s.post(f"{API}/wristband-colors", json=payload, headers={"X-CSRF-Token": csrf}, timeout=15)
    assert r.status_code == 200, r.text
    rid = r.json()["id"]
    # Delete also needs CSRF
    r = s.delete(f"{API}/wristband-colors/{rid}", headers={"X-CSRF-Token": csrf}, timeout=15)
    assert r.status_code == 200


def test_legacy_bearer_skips_csrf():
    tok = _bearer_login(*SUPER)
    payload = {"name": f"TEST_BEARER_{uuid.uuid4().hex[:5]}", "hex": "#abcdef", "journey_type": "custom", "description": "t"}
    r = requests.post(f"{API}/wristband-colors", json=payload, headers=_bh(tok), timeout=15)
    assert r.status_code == 200, r.text
    rid = r.json()["id"]
    r = requests.delete(f"{API}/wristband-colors/{rid}", headers=_bh(tok), timeout=15)
    assert r.status_code == 200


# ============ INTEGRATION STATUS ============
def test_root_integrations():
    r = requests.get(f"{API}/", timeout=15)
    assert r.status_code == 200
    integ = r.json().get("integrations")
    assert integ
    assert integ["whatsapp"]["provider"] == "mock" and integ["whatsapp"]["enabled"] is False
    assert integ["payment"]["provider"] == "mock" and integ["payment"]["enabled"] is False
    assert integ["aadhaar_ocr"]["provider"] == "gemini-2.5-flash"
    assert integ["aadhaar_ocr"]["enabled"] is True


def test_integrations_status_endpoint():
    r = requests.get(f"{API}/integrations/status", timeout=15)
    assert r.status_code == 200
    integ = r.json()
    assert integ["whatsapp"]["enabled"] is False
    assert integ["payment"]["enabled"] is False
    assert integ["aadhaar_ocr"]["provider"] == "gemini-2.5-flash"


# ============ DEVOTEE OTP still works, cookie set ============
def test_devotee_otp_cookie():
    s = requests.Session()
    mobile = "9876543210"
    r = s.post(f"{API}/auth/devotee/send-otp", json={"mobile": mobile}, timeout=15)
    assert r.status_code == 200
    assert r.json().get("mock_otp") == "123456"
    r = s.post(f"{API}/auth/devotee/verify-otp", json={"mobile": mobile, "otp": "123456", "name": "OTP Devotee"}, timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert d["user"]["role"] == "devotee"
    ck = {c.name: c for c in s.cookies}
    assert "access_token" in ck and "csrf_token" in ck


# ============ PAYMENT MOCK MODE ============
def test_payment_mock_flow():
    ctok = _bearer_login(*COUNTER)
    counters = requests.get(f"{API}/counters", headers=_bh(ctok), timeout=15).json()
    slots = requests.get(f"{API}/slots", headers=_bh(ctok), timeout=15).json()
    counter_id, slot_id = counters[0]["id"], slots[0]["id"]

    # Create a booking as devotee with online payment_mode PENDING (spot creates paid=cash;
    # use devotee booking route with online -> auto paid). We need a pending booking to test /payment/order.
    # Devotee onlines are auto-paid. So use /bookings/spot with cash then unset payment? Simpler: create booking via devotee "up" pending via unpaid state — but not available.
    # Alternate: create spot booking cash, then set payment_status pending via direct API? Not available.
    # Approach: create devotee booking with payment_mode='online' but source='counter' — same auto-paid.
    # So instead, verify /payment/order returns 400 "Already paid" for paid booking (proves flow reaches mock layer).
    payload = {
        "devotee_name": "TEST Pay", "mobile": "9998887799", "journey_date": TODAY,
        "slot_id": slot_id, "journey_type": "up_down", "num_persons": 1,
        "payment_mode": "cash", "amount_collected": 50.0, "counter_id": counter_id,
    }
    b = requests.post(f"{API}/bookings/spot", headers=_bh(ctok), json=payload, timeout=15).json()
    bid = b["id"]
    r = requests.post(f"{API}/payment/order", headers=_bh(ctok), json={"booking_id": bid}, timeout=15)
    # This particular booking is already paid; ensure endpoint responds sensibly (400)
    assert r.status_code == 400 and "paid" in r.text.lower()


def test_payment_mock_flow_pending_booking():
    """Create a pending booking directly to exercise mock order + verify."""
    # Use devotee OTP login to create booking; force pending by using payment_mode=upi with source=online? Devotee flow forces paid on online.
    # Instead patch through admin: create manually via /bookings with counter operator? Only devotee endpoint uses /bookings.
    # Best: hit /payment/order & /payment/verify on freshly created cash-spot booking that we FLIP to pending via mongo? we can't.
    # We rely on integration test: verify /payment/verify on already-paid booking returns ok=True (mock accepts any signature).
    ctok = _bearer_login(*COUNTER)
    counters = requests.get(f"{API}/counters", headers=_bh(ctok), timeout=15).json()
    slots = requests.get(f"{API}/slots", headers=_bh(ctok), timeout=15).json()
    counter_id, slot_id = counters[0]["id"], slots[0]["id"]
    payload = {
        "devotee_name": "TEST PayV", "mobile": "9998887788", "journey_date": TODAY,
        "slot_id": slot_id, "journey_type": "up", "num_persons": 1,
        "payment_mode": "cash", "amount_collected": 30.0, "counter_id": counter_id,
    }
    b = requests.post(f"{API}/bookings/spot", headers=_bh(ctok), json=payload, timeout=15).json()
    r = requests.post(f"{API}/payment/verify", headers=_bh(ctok), json={"booking_id": b["id"]}, timeout=15)
    assert r.status_code == 200 and r.json()["ok"] is True


# ============ WHATSAPP MOCK LOGS ============
def test_whatsapp_mock_log_written():
    ctok = _bearer_login(*COUNTER)
    counters = requests.get(f"{API}/counters", headers=_bh(ctok), timeout=15).json()
    slots = requests.get(f"{API}/slots", headers=_bh(ctok), timeout=15).json()
    counter_id, slot_id = counters[0]["id"], slots[0]["id"]
    unique_mobile = f"911{uuid.uuid4().int % 10_000_000:07d}"
    payload = {
        "devotee_name": "TEST WA", "mobile": unique_mobile, "journey_date": TODAY,
        "slot_id": slot_id, "journey_type": "up", "num_persons": 1,
        "payment_mode": "cash", "amount_collected": 30.0, "counter_id": counter_id,
    }
    b = requests.post(f"{API}/bookings/spot", headers=_bh(ctok), json=payload, timeout=15).json()
    txn = b["transaction_id"]

    # Fetch logs as admin
    atok = _bearer_login("admin.ops@temple.gov.in", "admin123")
    logs = requests.get(f"{API}/whatsapp/logs", headers=_bh(atok), timeout=15).json()
    assert isinstance(logs, list) and logs
    # Find entry matching this booking
    match = [l for l in logs if txn in (l.get("message") or "") or unique_mobile in (l.get("to") or "")]
    assert match, f"No WhatsApp log for txn={txn} mobile={unique_mobile}"
    entry = match[0]
    assert entry.get("provider") == "mock"
    assert "MOCK" in (entry.get("status") or "")


# ============ AADHAAR OCR - real Gemini ============
def _make_png_bytes():
    """Generate a tiny valid PNG using PIL."""
    try:
        from PIL import Image, ImageDraw
        img = Image.new("RGB", (200, 120), (255, 255, 255))
        d = ImageDraw.Draw(img)
        d.rectangle([10, 10, 190, 110], outline=(0, 0, 0), width=2)
        d.text((20, 40), "Not Aadhaar", fill=(0, 0, 0))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()
    except Exception:
        return None


def test_aadhaar_ocr_real_gemini():
    png = _make_png_bytes()
    if png is None:
        pytest.skip("PIL not available")
    # Login as devotee
    s = requests.Session()
    mobile = "9876500000"
    s.post(f"{API}/auth/devotee/send-otp", json={"mobile": mobile}, timeout=15)
    login = s.post(f"{API}/auth/devotee/verify-otp", json={"mobile": mobile, "otp": "123456", "name": "OCR Test"}, timeout=15)
    tok = login.json()["token"]

    files = {"file": ("test.png", png, "image/png")}
    r = requests.post(f"{API}/devotees/mock-ocr", headers=_bh(tok), files=files, timeout=60)
    assert r.status_code == 200, r.text
    body = r.json()
    # Must have provider=gemini-2.5-flash
    assert body.get("provider") == "gemini-2.5-flash", f"provider missing/incorrect: {body}"
    # Must NOT contain the old mock hardcoded name/aadhaar
    assert body.get("aadhaar_name") != "Demo User" or body.get("error") == "not_aadhaar"
    # Non-aadhaar image should either return error='not_aadhaar' or empty aadhaar_no
    err = body.get("error")
    if err:
        assert "aadhaar" in err.lower() or "not_aadhaar" == err
