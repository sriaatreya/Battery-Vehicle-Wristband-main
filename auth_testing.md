# Auth Testing Playbook

## Roles Seeded
- Super Admin: `admin@temple.gov.in / admin123`
- Admin: `admin.ops@temple.gov.in / admin123`
- Counter Operator: `counter1@temple.gov.in / counter123`
- Manager: `manager@temple.gov.in / manager123`
- Driver: `driver1@temple.gov.in / driver123`
- Protocol Officer: `protocol1@temple.gov.in / protocol123`

Devotee login is via mobile + OTP. Mock OTP is always `123456`.

## API Endpoints
- POST /api/auth/login
- POST /api/auth/logout
- GET  /api/auth/me
- POST /api/auth/devotee/send-otp {mobile}
- POST /api/auth/devotee/verify-otp {mobile, otp}

## Verification
```
curl -X POST $REACT_APP_BACKEND_URL/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@temple.gov.in","password":"admin123"}'
```
Should return `{token, user:{...}}`.

```
curl $REACT_APP_BACKEND_URL/api/auth/me -H "Authorization: Bearer <token>"
```
