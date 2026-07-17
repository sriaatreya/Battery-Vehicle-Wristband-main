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

## Test Results (cumulative)
| Iteration | Backend | Frontend |
|-----------|---------|----------|
| 1 | 26/26 | 100% |
| 2 | 39/39 | 100% |
| 3 (initial) | 15/16 | 90% |
| 3 (after fix) | 16/16 | 100% |

## Backlog / P1
- Add Twilio + Razorpay credentials to activate live WhatsApp & payments
- Split server.py (1303 lines) into router modules (`auth`, `bookings`, `dcr`, `system`, `cms`)
- Add `booking_date` day-string index for faster DCR queries
- Real-time driver manifest via WebSocket
- Multi-language public site
- Better subprocess error surfacing in `mongodump` endpoint

## Test Credentials
See `/app/memory/test_credentials.md`. Counter Operator is pre-assigned to Counter C1 and Driver to Vehicle BV-001.
