"""Backend integration tests for Temple Wristband ERP.
Covers: Auth (staff+devotee), Config CRUD + RBAC, Booking lifecycle, QR verify,
Protocol/Reprint flows, Stock/DCR, Reports, CMS.
"""
import os
import uuid
import datetime as dt
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://devotee-qr-portal.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

CREDS = {
    "super_admin": ("admin@temple.gov.in", "admin123"),
    "admin": ("admin.ops@temple.gov.in", "admin123"),
    "counter_operator": ("counter1@temple.gov.in", "counter123"),
    "manager": ("manager@temple.gov.in", "manager123"),
    "driver": ("driver1@temple.gov.in", "driver123"),
    "protocol_officer": ("protocol1@temple.gov.in", "protocol123"),
}

TODAY = dt.datetime.utcnow().date().isoformat()


def _login(role):
    email, password = CREDS[role]
    r = requests.post(f"{API}/auth/login", json={"email": email, "password": password}, timeout=15)
    assert r.status_code == 200, f"Login failed for {role}: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and "user" in data
    assert data["user"]["role"] == role
    return data["token"], data["user"]


def _h(tok):
    return {"Authorization": f"Bearer {tok}"}


# ============================ AUTH ============================
@pytest.mark.parametrize("role", list(CREDS.keys()))
def test_staff_login(role):
    tok, user = _login(role)
    r = requests.get(f"{API}/auth/me", headers=_h(tok), timeout=15)
    assert r.status_code == 200
    assert r.json()["role"] == role


def test_login_bad_credentials():
    r = requests.post(f"{API}/auth/login", json={"email": "admin@temple.gov.in", "password": "wrong"}, timeout=15)
    assert r.status_code == 401


def test_devotee_otp_flow():
    mobile = "9876543210"
    r = requests.post(f"{API}/auth/devotee/send-otp", json={"mobile": mobile}, timeout=15)
    assert r.status_code == 200
    r = requests.post(f"{API}/auth/devotee/verify-otp", json={"mobile": mobile, "otp": "123456", "name": "Test Devotee"}, timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert "token" in data and data["user"]["role"] == "devotee"


def test_devotee_otp_invalid():
    mobile = "9876543211"
    requests.post(f"{API}/auth/devotee/send-otp", json={"mobile": mobile}, timeout=15)
    r = requests.post(f"{API}/auth/devotee/verify-otp", json={"mobile": mobile, "otp": "000000"}, timeout=15)
    assert r.status_code == 401


# ======================== CONFIG CRUD + RBAC ========================
def test_config_crud_counters():
    tok, _ = _login("super_admin")
    # List
    r = requests.get(f"{API}/counters", headers=_h(tok), timeout=15)
    assert r.status_code == 200 and isinstance(r.json(), list)
    # Create
    payload = {"name": f"TEST_Counter_{uuid.uuid4().hex[:6]}", "code": f"TC_{uuid.uuid4().hex[:6]}", "type": "battery_vehicle", "active": True}
    r = requests.post(f"{API}/counters", headers=_h(tok), json=payload, timeout=15)
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    # Update
    r = requests.put(f"{API}/counters/{cid}", headers=_h(tok), json={**payload, "name": "TEST_Counter_updated"}, timeout=15)
    assert r.status_code == 200
    # Verify
    items = requests.get(f"{API}/counters", headers=_h(tok), timeout=15).json()
    assert any(c["id"] == cid and c["name"] == "TEST_Counter_updated" for c in items)
    # Delete
    r = requests.delete(f"{API}/counters/{cid}", headers=_h(tok), timeout=15)
    assert r.status_code == 200


@pytest.mark.parametrize("resource,payload", [
    ("slots", {"time": "TEST 09:00", "capacity": 50, "active": True}),
    ("shifts", {"name": "TEST Shift", "start_time": "06:00", "end_time": "14:00", "active": True}),
    ("vehicles", {"code": f"TEST_V_{uuid.uuid4().hex[:4]}", "capacity": 8, "active": True}),
    ("routes", {"name": "TEST Route", "from_place": "A", "to_place": "B", "distance_km": 2.5}),
    ("wristband-colors", {"name": "TEST Color", "hex": "#123456", "journey_type": "custom", "description": "t"}),
    ("fares", {"journey_type": "test_type", "amount": 100.0}),
    ("quotas", {"type": "daily", "name": "TEST Quota", "count": 10}),
])
def test_config_crud_generic(resource, payload):
    tok, _ = _login("super_admin")
    r = requests.post(f"{API}/{resource}", headers=_h(tok), json=payload, timeout=15)
    assert r.status_code == 200, f"POST {resource}: {r.text}"
    rid = r.json()["id"]
    r = requests.delete(f"{API}/{resource}/{rid}", headers=_h(tok), timeout=15)
    assert r.status_code == 200


def test_rbac_counter_cannot_create_counter():
    tok, _ = _login("counter_operator")
    r = requests.post(f"{API}/counters", headers=_h(tok), json={"name": "X", "code": "X"}, timeout=15)
    assert r.status_code == 403


# ======================== BOOKING LIFECYCLE ========================
@pytest.fixture(scope="module")
def sa_token():
    tok, _ = _login("super_admin")
    return tok


@pytest.fixture(scope="module")
def counter_ctx(sa_token):
    counters = requests.get(f"{API}/counters", headers=_h(sa_token), timeout=15).json()
    slots = requests.get(f"{API}/slots", headers=_h(sa_token), timeout=15).json()
    assert counters and slots, "Seed data missing"
    return counters[0]["id"], slots[0]["id"]


def test_spot_booking_lifecycle(counter_ctx):
    counter_id, slot_id = counter_ctx
    ctok, _ = _login("counter_operator")
    payload = {
        "devotee_name": "TEST Devotee",
        "mobile": "9998887777",
        "journey_date": TODAY,
        "slot_id": slot_id,
        "journey_type": "up_down",
        "num_persons": 1,
        "payment_mode": "cash",
        "amount_collected": 50.0,
        "counter_id": counter_id,
    }
    r = requests.post(f"{API}/bookings/spot", headers=_h(ctok), json=payload, timeout=15)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["status"] == "paid" and b["payment_status"] == "paid"
    bid = b["id"]

    # wristband
    r = requests.get(f"{API}/bookings/{bid}/wristband", headers=_h(ctok), timeout=15)
    assert r.status_code == 200, r.text
    wb = r.json()
    assert "qr_image" in wb or "qr_png" in wb or "qr" in wb or any("qr" in k.lower() for k in wb.keys())

    # print
    r = requests.post(f"{API}/bookings/{bid}/print", headers=_h(ctok), timeout=15)
    assert r.status_code == 200

    # Driver: UP verify
    dtok, _ = _login("driver")
    r = requests.post(f"{API}/qr/verify", headers=_h(dtok), json={"qr_data": b["transaction_id"], "direction": "up"}, timeout=15)
    assert r.status_code == 200 and r.json()["valid"] is True
    # DOWN verify
    r = requests.post(f"{API}/qr/verify", headers=_h(dtok), json={"qr_data": b["transaction_id"], "direction": "down"}, timeout=15)
    assert r.status_code == 200 and r.json()["valid"] is True
    # UP again — should fail
    r = requests.post(f"{API}/qr/verify", headers=_h(dtok), json={"qr_data": b["transaction_id"], "direction": "up"}, timeout=15)
    assert r.status_code == 200
    body = r.json()
    assert body["valid"] is False and "UP" in body.get("reason", "")


# ======================== DEVOTEE BOOKING FLOW ========================
def test_devotee_booking_flow(counter_ctx):
    _, slot_id = counter_ctx
    mobile = f"90000{uuid.uuid4().int % 100000:05d}"
    requests.post(f"{API}/auth/devotee/send-otp", json={"mobile": mobile}, timeout=15)
    r = requests.post(f"{API}/auth/devotee/verify-otp", json={"mobile": mobile, "otp": "123456", "name": "Devotee X"}, timeout=15)
    dtok = r.json()["token"]

    # Update profile with matching aadhaar_name for ocr_verified
    r = requests.put(f"{API}/devotees/me", headers=_h(dtok), json={"name": "Ravi Kumar", "aadhaar_no": "1234-5678-9012", "aadhaar_name": "Ravi Kumar"}, timeout=15)
    assert r.status_code == 200
    prof = r.json()
    assert prof.get("ocr_verified") is True
    assert prof.get("profile_complete") is True

    # Online booking auto paid
    r = requests.post(f"{API}/bookings", headers=_h(dtok), json={
        "journey_date": TODAY, "slot_id": slot_id, "journey_type": "up_down",
        "num_persons": 1, "payment_mode": "online", "source": "online"
    }, timeout=15)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["status"] == "paid" and b["payment_mode"] == "online"

    # Devotee list filter
    r = requests.get(f"{API}/bookings", headers=_h(dtok), timeout=15)
    assert r.status_code == 200
    lst = r.json()
    assert any(x["id"] == b["id"] for x in lst)


# ======================== PROTOCOL FLOW ========================
def test_protocol_flow(counter_ctx):
    _, slot_id = counter_ctx
    ptok, _ = _login("protocol_officer")
    r = requests.post(f"{API}/protocol-requests", headers=_h(ptok), json={
        "devotee_name": "TEST VIP", "mobile": "9111122222", "journey_date": TODAY,
        "slot_id": slot_id, "reference": "MLA Ref", "num_persons": 2
    }, timeout=15)
    assert r.status_code == 200
    pid = r.json()["id"]

    mtok, _ = _login("manager")
    pending = requests.get(f"{API}/protocol-requests?status=pending", headers=_h(mtok), timeout=15).json()
    assert any(p["id"] == pid for p in pending)

    r = requests.post(f"{API}/protocol-requests/{pid}/action", headers=_h(mtok), json={"action": "approve", "remarks": "ok"}, timeout=15)
    assert r.status_code == 200

    # verify booking with journey_type=protocol was auto-created
    bookings = requests.get(f"{API}/bookings?journey_date={TODAY}", headers=_h(mtok), timeout=15).json()
    assert any(b.get("journey_type") == "protocol" and b.get("protocol_request_id") == pid for b in bookings)


# ======================== REPRINT FLOW ========================
def test_reprint_flow(counter_ctx):
    counter_id, slot_id = counter_ctx
    ctok, _ = _login("counter_operator")
    b = requests.post(f"{API}/bookings/spot", headers=_h(ctok), json={
        "devotee_name": "TEST RP", "mobile": "9223344556", "journey_date": TODAY,
        "slot_id": slot_id, "journey_type": "up", "num_persons": 1, "payment_mode": "cash",
        "amount_collected": 30.0, "counter_id": counter_id
    }, timeout=15).json()
    bid = b["id"]
    requests.post(f"{API}/bookings/{bid}/print", headers=_h(ctok), timeout=15)

    r = requests.post(f"{API}/reprints", headers=_h(ctok), json={"booking_id": bid, "reason": "torn"}, timeout=15)
    assert r.status_code == 200
    rid = r.json()["id"]

    mtok, _ = _login("manager")
    r = requests.post(f"{API}/reprints/{rid}/action", headers=_h(mtok), json={"action": "approve"}, timeout=15)
    assert r.status_code == 200

    got = requests.get(f"{API}/bookings/{bid}", headers=_h(mtok), timeout=15).json()
    assert got.get("reprint_count", 0) >= 1


# ======================== STOCK & DCR ========================
def test_stock_and_dcr(counter_ctx):
    counter_id, _ = _login("counter_operator")[0], None
    ctok, _ = _login("counter_operator")
    cid, _ = counter_ctx
    r = requests.post(f"{API}/stock", headers=_h(ctok), json={
        "counter_id": cid, "entry_date": TODAY, "opening": 100, "issued": 20, "damaged": 2, "returned": 5
    }, timeout=15)
    assert r.status_code == 200, r.text
    items = requests.get(f"{API}/stock?counter_id={cid}&entry_date={TODAY}", headers=_h(ctok), timeout=15).json()
    assert items and "balance" in items[0]

    r = requests.post(f"{API}/dcr", headers=_h(ctok), json={
        "counter_id": cid, "date": TODAY, "cash": 500, "upi": 200, "card": 0, "online": 0, "expected_total": 700
    }, timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert d["total"] == 700 and d["difference"] == 0


# ======================== REPORTS ========================
def test_reports_and_logs():
    tok, _ = _login("admin")
    r = requests.get(f"{API}/reports/summary", headers=_h(tok), timeout=15)
    assert r.status_code == 200
    for k in ["total_bookings", "total_collections", "by_journey_type"]:
        assert k in r.json()
    r = requests.get(f"{API}/reports/bookings-by-date?days=7", headers=_h(tok), timeout=15)
    assert r.status_code == 200 and len(r.json()) == 7
    r = requests.get(f"{API}/audit-logs", headers=_h(tok), timeout=15)
    assert r.status_code == 200 and isinstance(r.json(), list)
    r = requests.get(f"{API}/whatsapp/logs", headers=_h(tok), timeout=15)
    assert r.status_code == 200 and isinstance(r.json(), list)


# ======================== CMS ========================
def test_cms_pages_and_public():
    tok, _ = _login("super_admin")
    r = requests.put(f"{API}/cms/pages/homepage", headers=_h(tok), json={
        "slug": "homepage", "title": "TEST Home", "content": "<p>hi</p>", "meta": {}
    }, timeout=15)
    assert r.status_code == 200
    r = requests.get(f"{API}/cms/pages/homepage", timeout=15)
    assert r.status_code == 200 and r.json()["title"] == "TEST Home"

    # public endpoints without auth
    for ep in ["/public/announcements", "/public/faqs", "/public/temple-info", "/public/banners", "/public/news", "/public/gallery"]:
        r = requests.get(f"{API}{ep}", timeout=15)
        assert r.status_code == 200, f"{ep}: {r.status_code}"


def test_cms_announcement_crud():
    tok, _ = _login("admin")
    r = requests.post(f"{API}/announcements", headers=_h(tok), json={"title": "TEST Ann", "body": "hi", "active": True}, timeout=15)
    assert r.status_code == 200
    aid = r.json()["id"]
    r = requests.delete(f"{API}/announcements/{aid}", headers=_h(tok), timeout=15)
    assert r.status_code == 200
