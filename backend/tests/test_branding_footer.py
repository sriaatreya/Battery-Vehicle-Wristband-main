import os
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # Fallback to frontend/.env
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL"):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

SUPER = {"email": "admin@temple.gov.in", "password": "admin123"}
ADMIN = {"email": "admin.ops@temple.gov.in", "password": "admin123"}


def login(session, creds):
    r = session.post(f"{BASE_URL}/api/auth/login", json=creds)
    assert r.status_code == 200, r.text
    data = r.json()
    token = data.get("access_token") or data.get("token")
    if token:
        session.headers.update({"Authorization": f"Bearer {token}"})
    return data


@pytest.fixture(scope="module")
def super_session():
    s = requests.Session()
    login(s, SUPER)
    yield s
    # Restore defaults
    s.put(f"{BASE_URL}/api/branding", json={
        "footer_description": "Official Battery Vehicle booking portal. Enterprise ERP + CMS by Temple Administration.",
        "footer_copyright": "Battery Vehicle Wristband ERP",
    })


@pytest.fixture(scope="module")
def admin_session():
    s = requests.Session()
    login(s, ADMIN)
    return s


def test_get_branding_has_footer_fields():
    r = requests.get(f"{BASE_URL}/api/branding")
    assert r.status_code == 200
    d = r.json()
    assert "footer_description" in d
    assert "footer_copyright" in d
    assert isinstance(d["footer_description"], str) and len(d["footer_description"]) > 0
    assert isinstance(d["footer_copyright"], str) and len(d["footer_copyright"]) > 0


def test_put_branding_updates_footer_fields(super_session):
    payload = {
        "footer_description": "TEST_DESC — Managed by Shri Mata Vaishno Devi Shrine Board.",
        "footer_copyright": "TEST_COPY — Yatra Pass System v2",
    }
    r = super_session.put(f"{BASE_URL}/api/branding", json=payload)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["footer_description"] == payload["footer_description"]
    assert d["footer_copyright"] == payload["footer_copyright"]

    # Verify persistence via GET
    r2 = requests.get(f"{BASE_URL}/api/branding")
    d2 = r2.json()
    assert d2["footer_description"] == payload["footer_description"]
    assert d2["footer_copyright"] == payload["footer_copyright"]


def test_partial_put_does_not_wipe_hero(super_session):
    # snapshot hero fields
    before = requests.get(f"{BASE_URL}/api/branding").json()
    hero_title_before = before["hero_title"]
    hero_subtitle_before = before["hero_subtitle"]
    hero_image_before = before["hero_image_url"]

    r = super_session.put(f"{BASE_URL}/api/branding", json={
        "footer_description": "TEST_PARTIAL_ONLY_DESC"
    })
    assert r.status_code == 200
    d = r.json()
    assert d["footer_description"] == "TEST_PARTIAL_ONLY_DESC"
    assert d["hero_title"] == hero_title_before
    assert d["hero_subtitle"] == hero_subtitle_before
    assert d["hero_image_url"] == hero_image_before


def test_admin_forbidden_from_put_branding(admin_session):
    r = admin_session.put(f"{BASE_URL}/api/branding", json={"footer_description": "SHOULD_FAIL"})
    assert r.status_code == 403, f"Expected 403, got {r.status_code}: {r.text}"
