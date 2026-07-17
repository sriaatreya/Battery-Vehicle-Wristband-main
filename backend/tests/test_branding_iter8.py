"""Iteration 8: Branding endpoints - temple_name default, editable footer_copyright."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://devotee-qr-portal.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

SUPER = {"email": "admin@temple.gov.in", "password": "admin123"}
ADMIN = {"email": "admin.ops@temple.gov.in", "password": "admin123"}

RESTORE = {
    "temple_name": "Shri Mata Vaishno Devi Shrine Board",
    "tagline": "Battery Vehicle · Wristband ERP",
    "footer_copyright": "© 2026 Shri Mata Vaishno Devi Shrine Board · Battery Vehicle Wristband ERP",
}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=15)
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    tok = r.json().get("access_token") or r.json().get("token")
    assert tok, r.json()
    return {"Authorization": f"Bearer {tok}"}


@pytest.fixture(scope="module")
def super_headers():
    return _login(SUPER)


def test_get_branding_defaults():
    r = requests.get(f"{API}/branding", timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert data["temple_name"] == "Shri Mata Vaishno Devi Shrine Board", data
    fc = data.get("footer_copyright", "")
    assert fc.startswith("©"), f"footer_copyright must start with '©': {fc!r}"


def test_put_branding_footer_custom(super_headers):
    custom = "© 2027 Test Temple · Custom Suffix"
    r = requests.put(f"{API}/branding", json={"footer_copyright": custom}, headers=super_headers, timeout=15)
    assert r.status_code == 200, r.text
    g = requests.get(f"{API}/branding", timeout=15).json()
    assert g["footer_copyright"] == custom, g


def test_put_branding_temple_name(super_headers):
    new_name = "TEST_Temple Edited"
    r = requests.put(f"{API}/branding", json={"temple_name": new_name}, headers=super_headers, timeout=15)
    assert r.status_code == 200, r.text
    g = requests.get(f"{API}/branding", timeout=15).json()
    assert g["temple_name"] == new_name


def test_admin_forbidden_put_branding():
    hdrs = _login(ADMIN)
    r = requests.put(f"{API}/branding", json={"temple_name": "hack"}, headers=hdrs, timeout=15)
    assert r.status_code in (401, 403), f"Expected 403, got {r.status_code}: {r.text}"


def test_zzz_restore_branding(super_headers):
    r = requests.put(f"{API}/branding", json=RESTORE, headers=super_headers, timeout=15)
    assert r.status_code == 200, r.text
    g = requests.get(f"{API}/branding", timeout=15).json()
    assert g["temple_name"] == RESTORE["temple_name"]
    assert g["footer_copyright"] == RESTORE["footer_copyright"]
    assert g["tagline"] == RESTORE["tagline"]
