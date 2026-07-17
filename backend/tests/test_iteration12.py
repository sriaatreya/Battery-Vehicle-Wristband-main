"""Iteration 12: branding wristband fields + export.sql/.db endpoints."""
import os
import sqlite3
import tempfile
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
API = f"{BASE_URL}/api"

SUPER = {"email": "admin@temple.gov.in", "password": "admin123"}
ADMIN_OPS = {"email": "admin.ops@temple.gov.in", "password": "admin123"}
COUNTER = {"email": "counter1@temple.gov.in", "password": "counter123"}


def _login(creds):
    r = requests.post(f"{API}/auth/login", json=creds, timeout=30)
    assert r.status_code == 200, f"login failed for {creds['email']}: {r.status_code} {r.text}"
    return r.json().get("token") or r.json().get("access_token")


@pytest.fixture(scope="module")
def super_token():
    return _login(SUPER)


@pytest.fixture(scope="module")
def admin_ops_token():
    return _login(ADMIN_OPS)


@pytest.fixture(scope="module")
def counter_token():
    return _login(COUNTER)


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


# -------- Branding wristband size fields --------
class TestBrandingWristbandSizes:
    def test_get_branding_has_new_fields(self, super_token):
        r = requests.get(f"{API}/branding", headers=H(super_token), timeout=15)
        assert r.status_code == 200
        b = r.json()
        assert "wristband_logo_size" in b, f"missing wristband_logo_size: {list(b.keys())}"
        assert "wristband_temple_name_size" in b
        assert isinstance(b["wristband_logo_size"], int)
        assert isinstance(b["wristband_temple_name_size"], int)

    def test_put_branding_persists_new_fields(self, super_token):
        # Update
        payload = {"wristband_logo_size": 20, "wristband_temple_name_size": 12}
        r = requests.put(f"{API}/branding", headers=H(super_token), json=payload, timeout=15)
        assert r.status_code == 200, r.text
        # Verify persisted
        g = requests.get(f"{API}/branding", headers=H(super_token), timeout=15).json()
        assert g["wristband_logo_size"] == 20
        assert g["wristband_temple_name_size"] == 12
        # Restore
        restore = {"wristband_logo_size": 14, "wristband_temple_name_size": 9}
        requests.put(f"{API}/branding", headers=H(super_token), json=restore, timeout=15)
        g2 = requests.get(f"{API}/branding", headers=H(super_token), timeout=15).json()
        assert g2["wristband_logo_size"] == 14
        assert g2["wristband_temple_name_size"] == 9


# -------- Export endpoints --------
class TestExportEndpoints:
    def test_export_sql_super_admin(self, super_token):
        r = requests.get(f"{API}/system/export.sql", headers=H(super_token), timeout=60)
        assert r.status_code == 200, r.text[:400]
        ct = r.headers.get("content-type", "")
        assert "application/sql" in ct, f"content-type={ct}"
        cd = r.headers.get("content-disposition", "")
        assert "attachment" in cd.lower()
        assert "temple_erp_" in cd and ".sql" in cd, f"content-disposition={cd}"
        body = r.text
        assert body.startswith("-- Battery Vehicle Wristband ERP"), body[:200]
        assert "CREATE TABLE dbo.users" in body
        assert "INSERT INTO dbo.users" in body

    def test_export_db_super_admin(self, super_token):
        r = requests.get(f"{API}/system/export.db", headers=H(super_token), timeout=60)
        assert r.status_code == 200
        assert "application/octet-stream" in r.headers.get("content-type", "")
        content = r.content
        assert content[:16] == b"SQLite format 3\x00", f"invalid header: {content[:16]!r}"
        # Save and open
        with tempfile.NamedTemporaryFile(delete=False, suffix=".db") as f:
            f.write(content)
            path = f.name
        try:
            conn = sqlite3.connect(path)
            tables = [row[0] for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            ).fetchall()]
            for tbl in ("users", "bookings", "counters"):
                assert tbl in tables, f"missing table {tbl}; got {tables}"
            user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            assert user_count >= 6, f"users has only {user_count} rows"
            conn.close()
        finally:
            os.unlink(path)

    def test_export_sql_forbidden_for_admin(self, admin_ops_token):
        r = requests.get(f"{API}/system/export.sql", headers=H(admin_ops_token), timeout=30)
        assert r.status_code == 403, f"expected 403 got {r.status_code}"

    def test_export_db_forbidden_for_admin(self, admin_ops_token):
        r = requests.get(f"{API}/system/export.db", headers=H(admin_ops_token), timeout=30)
        assert r.status_code == 403

    def test_export_sql_forbidden_for_counter(self, counter_token):
        r = requests.get(f"{API}/system/export.sql", headers=H(counter_token), timeout=30)
        assert r.status_code == 403
