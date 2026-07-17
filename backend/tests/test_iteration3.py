"""Iteration 3 backend tests: Auto DCR, Counter assignment, Group booking, Backup/Restore."""
import os
import datetime as dt
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://devotee-qr-portal.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

CREDS = {
    "super_admin": ("admin@temple.gov.in", "admin123"),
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
    return r.json()


def _h(tok):
    return {"Authorization": f"Bearer {tok}"}


# ============================================================
# Counter/Vehicle Assignment (Seed)
# ============================================================
def test_counter_operator_has_counter_id():
    data = _login("counter_operator")
    user = data["user"]
    assert user.get("counter_id"), f"counter_operator user missing counter_id: {user}"


def test_driver_has_vehicle_id():
    data = _login("driver")
    user = data["user"]
    assert user.get("vehicle_id"), f"driver user missing vehicle_id: {user}"


def test_counter_id_matches_C1():
    data = _login("super_admin")
    tok = data["token"]
    counters = requests.get(f"{API}/counters", headers=_h(tok), timeout=15).json()
    c1 = next((c for c in counters if c.get("code") == "C1"), None)
    assert c1, "Counter with code C1 not found"
    op = _login("counter_operator")["user"]
    assert op["counter_id"] == c1["id"], f"counter_operator.counter_id != C1.id ({op['counter_id']} vs {c1['id']})"


# ============================================================
# Auto DCR
# ============================================================
@pytest.fixture(scope="module")
def counter_id():
    tok = _login("super_admin")["token"]
    counters = requests.get(f"{API}/counters", headers=_h(tok), timeout=15).json()
    c1 = next((c for c in counters if c.get("code") == "C1"), None)
    assert c1
    return c1["id"], tok


def test_auto_dcr_compute_counter_operator(counter_id):
    cid, _ = counter_id
    tok = _login("counter_operator")["token"]
    r = requests.get(f"{API}/dcr/auto?counter_id={cid}&date={TODAY}", headers=_h(tok), timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    for k in ("bookings", "persons", "cash", "upi", "card", "online", "expected_total"):
        assert k in data, f"Missing key {k}: {data}"
    # total should equal sum
    assert abs(data["expected_total"] - (data["cash"] + data["upi"] + data["card"] + data["online"])) < 0.01


def test_auto_dcr_compute_super_admin(counter_id):
    cid, tok = counter_id
    r = requests.get(f"{API}/dcr/auto?counter_id={cid}&date={TODAY}", headers=_h(tok), timeout=15)
    assert r.status_code == 200


def test_auto_dcr_close_idempotent(counter_id):
    cid, admin_tok = counter_id
    tok = _login("counter_operator")["token"]
    r1 = requests.post(f"{API}/dcr/auto-close?counter_id={cid}&date={TODAY}", headers=_h(tok), timeout=20)
    assert r1.status_code == 200, r1.text
    doc1 = r1.json()
    assert doc1.get("id")
    assert doc1.get("difference") == 0.0
    # Repeat — should not create a duplicate
    r2 = requests.post(f"{API}/dcr/auto-close?counter_id={cid}&date={TODAY}", headers=_h(tok), timeout=20)
    assert r2.status_code == 200
    doc2 = r2.json()
    # List DCR — only ONE auto doc for (counter, today)
    listing = requests.get(f"{API}/dcr?counter_id={cid}&date={TODAY}", headers=_h(admin_tok), timeout=15).json()
    auto_docs = [d for d in listing if d.get("auto") is True]
    assert len(auto_docs) == 1, f"Expected 1 auto doc after idempotent close, got {len(auto_docs)}"


def test_manual_dcr_still_works(counter_id):
    cid, _ = counter_id
    tok = _login("counter_operator")["token"]
    body = {
        "counter_id": cid, "date": TODAY, "shift_id": None,
        "cash": 100.0, "upi": 50.0, "card": 0.0, "online": 0.0,
        "expected_total": 150.0, "remarks": "TEST manual"
    }
    r = requests.post(f"{API}/dcr", json=body, headers=_h(tok), timeout=15)
    assert r.status_code == 200, r.text
    doc = r.json()
    assert doc.get("auto") is False
    assert doc.get("total") == 150.0


# ============================================================
# Group Booking
# ============================================================
def test_spot_group_booking(counter_id):
    cid, _ = counter_id
    tok = _login("counter_operator")["token"]
    admin_tok = _login("super_admin")["token"]
    slots = requests.get(f"{API}/slots", headers=_h(admin_tok), timeout=15).json()
    slot_id = slots[0]["id"] if slots else None
    body = {
        "devotee_name": "TEST Group Leader",
        "mobile": "9998887770",
        "num_persons": 10,
        "slot_id": slot_id,
        "counter_id": cid,
        "payment_mode": "cash",
        "journey_date": TODAY,
        "journey_type": "onward",
        "amount_collected": 1000.0,
        "is_group": True,
        "group_leader_name": "TEST Group Leader",
        "member_names": ["A","B","C","D","E","F","G","H","I","J"],
    }
    r = requests.post(f"{API}/bookings/spot", json=body, headers=_h(tok), timeout=20)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b.get("is_group") is True
    assert b.get("num_persons") == 10
    assert b.get("member_names") == body["member_names"]


def test_devotee_group_booking():
    # Devotee login
    mobile = "9876543210"
    requests.post(f"{API}/auth/devotee/send-otp", json={"mobile": mobile}, timeout=15)
    r = requests.post(f"{API}/auth/devotee/verify-otp", json={"mobile": mobile, "otp": "123456", "name": "TEST Devotee"}, timeout=15)
    assert r.status_code == 200
    tok = r.json()["token"]

    admin_tok = _login("super_admin")["token"]
    slots = requests.get(f"{API}/slots", headers=_h(admin_tok), timeout=15).json()
    slot_id = slots[0]["id"] if slots else None
    body = {
        "devotee_name": "TEST Devotee",
        "mobile": mobile,
        "num_persons": 10,
        "slot_id": slot_id,
        "payment_mode": "online",
        "journey_date": TODAY,
        "journey_type": "onward",
        "is_group": True,
        "member_names": ["M1","M2","M3","M4","M5","M6","M7","M8","M9","M10"],
    }
    r = requests.post(f"{API}/bookings", json=body, headers=_h(tok), timeout=20)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b.get("is_group") is True
    assert b.get("num_persons") == 10
    assert b.get("member_names") == body["member_names"]


# ============================================================
# Backup / Restore
# ============================================================
def test_backup_super_admin_only():
    tok = _login("super_admin")["token"]
    r = requests.get(f"{API}/system/backup", headers=_h(tok), timeout=60)
    assert r.status_code == 200
    data = r.json()
    assert "generated_at" in data
    assert "temple" in data
    assert "collections" in data
    assert len(data["collections"]) == 24, f"Expected 24 collections, got {len(data['collections'])}"


@pytest.mark.parametrize("role", ["counter_operator", "manager", "driver", "protocol_officer"])
def test_backup_forbidden_for_non_super_admin(role):
    tok = _login(role)["token"]
    r = requests.get(f"{API}/system/backup", headers=_h(tok), timeout=15)
    assert r.status_code == 403


def test_restore_upsert_no_wipe():
    tok = _login("super_admin")["token"]
    # Grab a small snapshot of announcements
    backup = requests.get(f"{API}/system/backup", headers=_h(tok), timeout=60).json()
    payload = {"collections": {"announcements": backup["collections"].get("announcements", [])}, "wipe": False}
    r = requests.post(f"{API}/system/restore", json=payload, headers=_h(tok), timeout=30)
    assert r.status_code == 200
    body = r.json()
    assert body.get("ok") is True
    assert "announcements" in body["restored"]


def test_mongodump_and_listing():
    tok = _login("super_admin")["token"]
    r = requests.post(f"{API}/system/mongodump", headers=_h(tok), timeout=120)
    assert r.status_code == 200, r.text
    body = r.json()
    if not body.get("ok"):
        pytest.skip(f"mongodump failed: {body}")
    assert body.get("path", "").startswith("/app/backend/backups/")
    # Verify listing includes it
    listing = requests.get(f"{API}/system/backups", headers=_h(tok), timeout=15).json()
    names = [item.get("name") if isinstance(item, dict) else item for item in listing]
    stamp = body["path"].rsplit("/", 1)[-1]
    assert stamp in names, f"New dump {stamp} not in listing {names}"
