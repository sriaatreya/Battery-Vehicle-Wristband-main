"""Iteration 18: Wristband QR size, position, color strip width, devotee font size."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # Fallback to frontend .env
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

API = f"{BASE_URL}/api"

SUPER = {"email": "admin@temple.gov.in", "password": "admin123"}
ADMIN_OPS = {"email": "admin.ops@temple.gov.in", "password": "admin123"}


def _login(creds):
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json=creds, timeout=15)
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    tok = r.json().get("access_token") or r.json().get("token")
    if tok:
        s.headers.update({"Authorization": f"Bearer {tok}"})
    return s


@pytest.fixture(scope="module")
def super_client():
    return _login(SUPER)


@pytest.fixture(scope="module")
def admin_client():
    return _login(ADMIN_OPS)


@pytest.fixture(scope="module", autouse=True)
def _restore_defaults(super_client):
    yield
    super_client.put(f"{API}/branding", json={
        "wristband_qr_size": 70,
        "wristband_qr_position": "right",
        "wristband_color_strip_width": 22,
        "wristband_devotee_font_size": 13,
    }, timeout=15)


def test_get_branding_defaults_have_new_fields():
    r = requests.get(f"{API}/branding", timeout=15)
    assert r.status_code == 200
    data = r.json()
    for f in ("wristband_qr_size", "wristband_qr_position",
              "wristband_color_strip_width", "wristband_devotee_font_size"):
        assert f in data, f"missing field {f}"
    assert isinstance(data["wristband_qr_size"], int)
    assert isinstance(data["wristband_color_strip_width"], int)
    assert isinstance(data["wristband_devotee_font_size"], int)
    assert data["wristband_qr_position"] in ("left", "right")


def test_put_branding_updates_new_fields(super_client):
    payload = {
        "wristband_qr_size": 95,
        "wristband_qr_position": "left",
        "wristband_color_strip_width": 30,
        "wristband_devotee_font_size": 16,
    }
    r = super_client.put(f"{API}/branding", json=payload, timeout=15)
    assert r.status_code == 200, r.text
    body = r.json()
    for k, v in payload.items():
        assert body[k] == v

    # Verify persistence with GET
    r2 = requests.get(f"{API}/branding", timeout=15)
    d = r2.json()
    for k, v in payload.items():
        assert d[k] == v


@pytest.mark.parametrize("payload", [
    {"wristband_qr_size": 40},          # < ge=50
    {"wristband_qr_size": 200},         # > le=110
    {"wristband_qr_position": "top"},   # bad pattern
    {"wristband_color_strip_width": 60},  # > le=48
    {"wristband_devotee_font_size": 30},  # > le=22
])
def test_put_branding_validation_errors(super_client, payload):
    r = super_client.put(f"{API}/branding", json=payload, timeout=15)
    assert r.status_code == 422, f"expected 422 for {payload}, got {r.status_code} {r.text}"


def test_put_branding_forbidden_for_non_super_admin(admin_client):
    r = admin_client.put(f"{API}/branding", json={"wristband_qr_size": 80}, timeout=15)
    assert r.status_code == 403, f"expected 403, got {r.status_code} {r.text}"


def test_regression_existing_wristband_bounds(super_client):
    # wristband_logo_size ge=8 le=28
    r1 = super_client.put(f"{API}/branding", json={"wristband_logo_size": 5}, timeout=15)
    assert r1.status_code == 422
    r2 = super_client.put(f"{API}/branding", json={"wristband_logo_size": 40}, timeout=15)
    assert r2.status_code == 422
    # wristband_temple_name_size ge=7 le=18
    r3 = super_client.put(f"{API}/branding", json={"wristband_temple_name_size": 25}, timeout=15)
    assert r3.status_code == 422
