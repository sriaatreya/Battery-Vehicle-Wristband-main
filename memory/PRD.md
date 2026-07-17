# Battery Vehicle Wristband ERP + CMS — PRD

## Architecture (Current)
- **Frontend**: React 19 + React Router 7 + Tailwind + Recharts + html5-qrcode + sonner
- **Backend**: FastAPI + Motor (MongoDB) + JWT/bcrypt + qrcode + mongodump binary
- **Auth**: httpOnly cookies + CSRF token (double-submit); legacy `Authorization: Bearer` still accepted
- **Aadhaar OCR**: Real Gemini 2.5 Flash via Emergent LLM key
- **WhatsApp / Payment**: Env-driven — auto-activate when Twilio/Razorpay env keys are set

## Feature Matrix
### Iteration 1 (MVP)
- 7 role portals (Super Admin / Admin / Counter Op / Manager / Driver PWA / Protocol Officer PWA / Devotee)
- Devotee OTP + Aadhaar upload + booking flow + e-ticket
- Counter Spot Booking + wristband print (Zebra HC100 sizes: S 17.1cm / M 18.7cm / L 21.3cm / XL 24.1cm)
- Manager Reprint & Protocol approval queues
- Driver PWA (QR camera + manual + UP/DOWN tracking)
- Super Admin ERP (users, counters, slots, shifts, vehicles, routes, colors, fares, quotas, stock, DCR)
- Reports & Analytics (A4 print), Audit Logs, WhatsApp Center, Notifications
- CMS (homepage/terms/privacy/contact + Announcements/News/FAQs/Banners/Gallery)
- Public homepage with dynamic CMS

### Iteration 2 (Hardening)
- JWT → httpOnly cookies + CSRF token
- Real Aadhaar OCR via Gemini 2.5 Flash
- Twilio WhatsApp + Razorpay integration wiring (env-based)
- CORS reworked for credentialed requests
- Circular import fix, seed split, hook deps cleanup

### Iteration 3 (Operations)
- ✅ **Auto DCR** — cash/UPI/card/online computed from paid bookings; one-click Close Shift. Distinguishes AUTO vs MANUAL entries.
- ✅ **Counter assignment** — Counter Operator's counter_id set via seed → login response includes it → sidebar and forms lock the counter dropdown. Super Admin can pick any.
- ✅ **Group Booking** — 5/10/20/50/100 quick presets on both Counter Spot Booking (with per-member name inputs) and Devotee online booking. Print page renders N wristbands.
- ✅ **Backup & Restore** — JSON export/import (24 collections) + native `mongodump` runner + backups listing.
- ✅ Branding: gopuram-in-A logo integrated across sidebar, login, homepage, footer, PWAs, wristband watermark, favicon.ico + PWA manifest

### Iteration 4 (Bug fix)
- ✅ Fixed `spot_booking()` persistence of `is_group`, `group_leader_name`, `member_names`

### Iteration 12 — SQL Export + One-Tag-Per-Devotee + Zebra HC100 One-Per-Page + Wristband Size Controls (Feb 2026)
- ✅ **SQL exports**: New Super Admin endpoints `GET /api/system/export.sql` (Azure SQL Server T-SQL dump) and `GET /api/system/export.db` (portable SQLite). Download cards added to Backup & Restore page.
- ✅ **One-tag-per-devotee**: Any booking with N pax now prints N wristbands (removed the `is_group` gate). On-screen preview shows all N wristbands so the operator can verify member names before printing.
- ✅ **Zebra HC100 one-per-page**: `@media print` CSS now applies `page-break-after: always` on each `.bv-wristband`, `wb-print-stack` wrapper strips gap/padding, and `@page { size: 18.7cm 2.54cm; margin: 0 }` matches the HC100 label media. Body class `wb-print-{size}` switches @page dimensions for small/medium/large/xlarge.
- ✅ **Wristband typography controls**: Super Admin can adjust on-wristband logo size (8-28px) and temple-name font size (7-18px) via sliders on the Branding page. Values live-preview on the wristband immediately.

## Test Results
| Iteration | Backend | Frontend |
|-----------|---------|----------|
| 12 (this) | 7/7 | 100% |
- ✅ **Per-user sidebar permissions**: Super Admin can now grant/revoke individual sidebar menus per user via a checkbox grid in the Edit User modal.
- ✅ Backend `UserCreate`/`UserUpdate` accept optional `permissions: List[str]` (menu route keys); stored on user doc.
- ✅ `/api/auth/login`, `/api/auth/me`, `/api/users` always return `permissions` (default `None` → inherits role's full menu).
- ✅ Central menu registry at `/app/frontend/src/lib/menus.js` (`MENUS`, `getMenuOptionsForRole`, `getVisibleMenu`).
- ✅ `Sidebar.jsx` filters visible items via `getVisibleMenu(user)`.
- ✅ `CrudPage.jsx` supports new `type: "permissions"` field with role-driven checkbox grid + Select All.
- ✅ Super Admin cannot be restricted (shows helper message); Driver/Protocol Officer use PWA screens (no sidebar to restrict).

## Test Results (cumulative)
| Iteration | Backend | Frontend |
|-----------|---------|----------|
| 1 | 26/26 | 100% |
| 2 | 39/39 | 100% |
| 3 (initial) | 15/16 | 90% |
| 3 (after fix) | 16/16 | 100% |
| 5 (permissions) | 6/8 pytest + contract fix applied | 100% |

## Backlog / P1
- Add Twilio + Razorpay credentials to activate live WhatsApp & payments
- Split server.py (1303 lines) into router modules (`auth`, `bookings`, `dcr`, `system`, `cms`)
- Add `booking_date` day-string index for faster DCR queries
- Real-time driver manifest via WebSocket
- Multi-language public site
- Better subprocess error surfacing in `mongodump` endpoint

## Test Credentials
See `/app/memory/test_credentials.md`. Counter Operator is pre-assigned to Counter C1 and Driver to Vehicle BV-001.
