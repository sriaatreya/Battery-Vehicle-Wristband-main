"""Iteration 6: Branding hero fields (image/title/subtitle) + role guard on PUT /branding."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "http://localhost:8001").rstrip("/")

SUPER = {"email": "admin@temple.gov.in", "password": "admin123"}
ADMIN = {"email": "admin.ops@temple.gov.in", "password": "admin123"}


def _login(creds):
    s = requests.Session()
    r = s.post(f"{BASE_URL}/api/auth/login", json=creds, timeout=15)
    assert r.status_code == 200, f"login failed: {r.status_code} {r.text}"
    data = r.json()
    s.headers.update({
        "Authorization": f"Bearer {data['token']}",
        "X-CSRF-Token": data.get("csrf_token", ""),
        "Content-Type": "application/json",
    })
    return s


@pytest.fixture(scope="module")
def super_client():
    return _login(SUPER)


@pytest.fixture(scope="module")
def admin_client():
    return _login(ADMIN)


@pytest.fixture(scope="module")
def original_branding(super_client):
    r = super_client.get(f"{BASE_URL}/api/branding", timeout=10)
    assert r.status_code == 200
    return r.json()


def test_get_branding_has_hero_fields():
    r = requests.get(f"{BASE_URL}/api/branding", timeout=10)
    assert r.status_code == 200
    data = r.json()
    for k in ("hero_image_url", "hero_title", "hero_subtitle"):
        assert k in data, f"missing key {k}"
        assert isinstance(data[k], str) and data[k].strip() != "", f"{k} is empty/default missing"


def test_put_branding_super_admin_persists_hero(super_client, original_branding):
    payload = {
        "hero_image_url": "https://example.com/hero-test.jpg",
        "hero_title": "TEST_ Iteration6 Hero Title",
        "hero_subtitle": "TEST_ Iteration6 Hero Subtitle line.",
    }
    r = super_client.put(f"{BASE_URL}/api/branding", json=payload, timeout=15)
    assert r.status_code == 200, r.text
    body = r.json()
    for k, v in payload.items():
        assert body[k] == v

    # Verify with fresh GET
    r2 = requests.get(f"{BASE_URL}/api/branding", timeout=10)
    d = r2.json()
    for k, v in payload.items():
        assert d[k] == v


def test_partial_put_does_not_wipe_hero(super_client):
    # partial update only temple_name; hero fields should remain
    prev = requests.get(f"{BASE_URL}/api/branding", timeout=10).json()
    r = super_client.put(f"{BASE_URL}/api/branding", json={"temple_name": prev["temple_name"]}, timeout=15)
    assert r.status_code == 200
    now = r.json()
    assert now["hero_title"] == prev["hero_title"]
    assert now["hero_subtitle"] == prev["hero_subtitle"]
    assert now["hero_image_url"] == prev["hero_image_url"]


def test_admin_forbidden_on_put_branding(admin_client):
    r = admin_client.put(f"{BASE_URL}/api/branding", json={"hero_title": "Should Fail"}, timeout=15)
    assert r.status_code == 403, f"expected 403, got {r.status_code}: {r.text}"


def test_restore_branding(super_client, original_branding):
    # Restore original values
    payload = {
        "hero_image_url": original_branding["hero_image_url"],
        "hero_title": "Book your Battery Vehicle Wristband",
        "hero_subtitle": "Skip the queue with QR-verified wristband tickets. Instant WhatsApp confirmation, secure Aadhaar-verified booking, and dedicated counters for VIPs & Protocol.",
    }
    r = super_client.put(f"{BASE_URL}/api/branding", json=payload, timeout=15)
    assert r.status_code == 200
