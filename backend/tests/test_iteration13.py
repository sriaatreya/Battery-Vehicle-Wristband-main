"""Iteration 13 - wristband size Pydantic Field bounds on /api/branding."""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fallback to frontend/.env value
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL"):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": "admin@temple.gov.in", "password": "admin123"})
    assert r.status_code == 200, r.text
    j = r.json()
    return j.get("token") or j.get("access_token")


@pytest.fixture(scope="module")
def headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


def test_get_branding_defaults(headers):
    r = requests.get(f"{BASE_URL}/api/branding", headers=headers)
    assert r.status_code == 200
    d = r.json()
    assert isinstance(d.get("wristband_logo_size"), int)
    assert isinstance(d.get("wristband_temple_name_size"), int)
    assert 8 <= d["wristband_logo_size"] <= 28
    assert 7 <= d["wristband_temple_name_size"] <= 18


def test_put_valid_logo_size(headers):
    r = requests.put(f"{BASE_URL}/api/branding",
                     headers=headers,
                     json={"wristband_logo_size": 14})
    assert r.status_code == 200, r.text


def test_put_logo_size_over_max(headers):
    r = requests.put(f"{BASE_URL}/api/branding",
                     headers=headers,
                     json={"wristband_logo_size": 500})
    assert r.status_code == 422
    body = r.text
    assert "less_than_equal" in body or "le" in body


def test_put_logo_size_under_min(headers):
    r = requests.put(f"{BASE_URL}/api/branding",
                     headers=headers,
                     json={"wristband_logo_size": 1})
    assert r.status_code == 422
    assert "greater_than_equal" in r.text or "ge" in r.text


def test_put_temple_name_size_over_max(headers):
    r = requests.put(f"{BASE_URL}/api/branding",
                     headers=headers,
                     json={"wristband_temple_name_size": 100})
    assert r.status_code == 422


def test_put_temple_name_size_under_min(headers):
    r = requests.put(f"{BASE_URL}/api/branding",
                     headers=headers,
                     json={"wristband_temple_name_size": 0})
    assert r.status_code == 422
