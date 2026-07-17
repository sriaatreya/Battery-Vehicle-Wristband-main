"""Iteration 15: Wristband uses DB branding.temple_name (not env)."""
import os
import requests
import pytest

BASE = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE:
    # frontend/.env fallback for test env
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE = line.split("=", 1)[1].strip().strip('"').rstrip("/")


def _login(email, password):
    s = requests.Session()
    r = s.post(f"{BASE}/api/auth/login", json={"email": email, "password": password}, timeout=15)
    assert r.status_code == 200, f"login failed {r.status_code} {r.text}"
    csrf = s.cookies.get("csrf_token")
    if csrf:
        s.headers.update({"X-CSRF-Token": csrf})
    return s


@pytest.fixture(scope="module")
def super_admin():
    return _login("admin@temple.gov.in", "admin123")


@pytest.fixture(scope="module")
def counter_op():
    return _login("counter1@temple.gov.in", "counter123")


@pytest.fixture(scope="module")
def paid_booking_id(counter_op):
    # find a paid booking with num_persons>=1
    r = counter_op.get(f"{BASE}/api/bookings?payment_status=paid", timeout=15)
    assert r.status_code == 200, r.text
    items = r.json() if isinstance(r.json(), list) else r.json().get("items", [])
    assert items, "no paid bookings found"
    return items[0]["id"]


def test_wristband_temple_name_from_branding(counter_op, paid_booking_id):
    r = counter_op.get(f"{BASE}/api/bookings/{paid_booking_id}/wristband", timeout=15)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["temple_name"] == "Shri Mata Vaishno Devi Shrine Board", data
    assert "Sri Venkateswara" not in data["temple_name"]
    assert "logo_url" in data


def test_update_branding_reflects_in_wristband(super_admin, counter_op, paid_booking_id):
    # get current branding
    r = super_admin.get(f"{BASE}/api/branding", timeout=15)
    assert r.status_code == 200, r.text
    original = r.json()
    orig_name = original.get("temple_name")

    try:
        upd = super_admin.put(f"{BASE}/api/branding", json={"temple_name": "ACME Test Temple"}, timeout=15)
        assert upd.status_code == 200, upd.text

        r = counter_op.get(f"{BASE}/api/bookings/{paid_booking_id}/wristband", timeout=15)
        assert r.status_code == 200
        assert r.json()["temple_name"] == "ACME Test Temple"
    finally:
        restore = super_admin.put(
            f"{BASE}/api/branding",
            json={"temple_name": orig_name or "Shri Mata Vaishno Devi Shrine Board"},
            timeout=15,
        )
        assert restore.status_code == 200

    # verify restored
    r = counter_op.get(f"{BASE}/api/bookings/{paid_booking_id}/wristband", timeout=15)
    assert r.json()["temple_name"] == "Shri Mata Vaishno Devi Shrine Board"


def test_wristband_falls_back_to_env(super_admin, counter_op, paid_booking_id):
    """When temple_name absent in DB branding doc, falls back to env TEMPLE_NAME."""
    from pymongo import MongoClient
    with open("/app/backend/.env") as f:
        env = {ln.split("=", 1)[0]: ln.split("=", 1)[1].strip().strip('"') for ln in f if "=" in ln and not ln.startswith("#")}
    client = MongoClient(env["MONGO_URL"])
    coll = client[env["DB_NAME"]]["settings"]
    orig = coll.find_one({"key": "branding"})
    try:
        coll.update_one({"key": "branding"}, {"$unset": {"temple_name": ""}})
        r = counter_op.get(f"{BASE}/api/bookings/{paid_booking_id}/wristband", timeout=15)
        assert r.status_code == 200
        assert r.json()["temple_name"] == "Shri Mata Vaishno Devi Shrine Board"
    finally:
        if orig and "temple_name" in orig:
            coll.update_one({"key": "branding"}, {"$set": {"temple_name": orig["temple_name"]}})
        client.close()
