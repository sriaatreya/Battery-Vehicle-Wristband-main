"""Backend tests for per-user sidebar permissions feature."""
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or os.environ.get("PUBLIC_BACKEND_URL", "").rstrip("/")
# Read from frontend/.env if not in env
if not BASE_URL:
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

API = f"{BASE_URL}/api"

ADMIN = {"email": "admin@temple.gov.in", "password": "admin123"}
COUNTER = {"email": "counter1@temple.gov.in", "password": "counter123"}


def _bearer_login(creds):
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json=creds)
    assert r.status_code == 200, r.text
    data = r.json()
    s.headers.update({"Authorization": f"Bearer {data['token']}"})
    return s, data


@pytest.fixture(scope="module")
def admin_session():
    s, data = _bearer_login(ADMIN)
    return s, data


@pytest.fixture(scope="module")
def counter_session():
    s, data = _bearer_login(COUNTER)
    return s, data


def test_login_returns_permissions_field(admin_session):
    s, data = admin_session
    assert "user" in data
    # permissions field should exist (may be None for admin)
    assert "permissions" in data["user"]


def test_me_returns_permissions_field(admin_session):
    s, _ = admin_session
    r = s.get(f"{API}/auth/me")
    assert r.status_code == 200
    assert "permissions" in r.json()


def test_create_user_with_permissions(admin_session):
    s, _ = admin_session
    email = f"TEST_perm_{int(time.time())}@t.gov.in"
    perms = ["/app/counter", "/app/spot-booking", "/app/print-queue"]
    r = s.post(f"{API}/users", json={
        "email": email,
        "password": "test1234",
        "name": "TEST Perm User",
        "role": "counter_operator",
        "permissions": perms,
    })
    assert r.status_code == 200, r.text
    uid = r.json()["id"]
    assert r.json()["permissions"] == perms

    # verify via GET
    r2 = s.get(f"{API}/users")
    assert r2.status_code == 200
    found = [u for u in r2.json() if u["id"] == uid]
    assert found and found[0]["permissions"] == perms

    # cleanup
    s.delete(f"{API}/users/{uid}")


def test_update_user_permissions_persists(admin_session):
    s, _ = admin_session
    email = f"TEST_upd_{int(time.time())}@t.gov.in"
    r = s.post(f"{API}/users", json={
        "email": email, "password": "test1234", "name": "TEST Upd",
        "role": "counter_operator",
    })
    assert r.status_code == 200
    uid = r.json()["id"]

    new_perms = ["/app/counter", "/app/print-queue"]
    r2 = s.put(f"{API}/users/{uid}", json={"permissions": new_perms})
    assert r2.status_code == 200

    lst = s.get(f"{API}/users").json()
    got = [u for u in lst if u["id"] == uid][0]
    assert got["permissions"] == new_perms

    s.delete(f"{API}/users/{uid}")


def test_non_super_admin_cannot_create_user(counter_session):
    s, _ = counter_session
    r = s.post(f"{API}/users", json={
        "email": "TEST_forbid@t.gov.in", "password": "x", "name": "x", "role": "counter_operator",
    })
    assert r.status_code == 403


def test_non_super_admin_cannot_update_user(counter_session, admin_session):
    admin_s, _ = admin_session
    counter_s, _ = counter_session
    # find an existing user
    lst = admin_s.get(f"{API}/users").json()
    target = [u for u in lst if u["role"] == "counter_operator"][0]
    r = counter_s.put(f"{API}/users/{target['id']}", json={"permissions": []})
    assert r.status_code == 403


def test_login_as_counter_returns_permissions(counter_session):
    _, data = counter_session
    assert "permissions" in data["user"]


def test_counter1_persisted_restriction_flow(admin_session):
    """End-to-end: restrict counter1 permissions via API, then login as counter1 and confirm."""
    s, _ = admin_session
    lst = s.get(f"{API}/users").json()
    c1 = [u for u in lst if u["email"] == "counter1@temple.gov.in"][0]

    # restrict to only 3 menus
    restricted = ["/app/counter", "/app/spot-booking", "/app/print-queue"]
    r = s.put(f"{API}/users/{c1['id']}", json={"permissions": restricted})
    assert r.status_code == 200

    # login as counter1 -> permissions should reflect
    cs, cdata = _bearer_login(COUNTER)
    assert cdata["user"]["permissions"] == restricted
    me = cs.get(f"{API}/auth/me").json()
    assert me["permissions"] == restricted

    # restore full (None)
    r2 = s.put(f"{API}/users/{c1['id']}", json={"permissions": None})
    # None values are stripped by update filter; explicitly clear via direct field-> use empty list means "no menus".
    # To restore, send list of all counter_operator menus.
    full = ["/app/counter", "/app/spot-booking", "/app/print-queue", "/app/stock", "/app/dcr"]
    r3 = s.put(f"{API}/users/{c1['id']}", json={"permissions": full})
    assert r3.status_code == 200
