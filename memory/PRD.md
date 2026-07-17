# Battery Vehicle Wristband ERP + CMS — PRD

## Original Problem Statement
Enterprise ERP + CMS for Temple Administration managing Battery Vehicle bookings, Wristband issuance, QR verification, online payments, counter operations, protocol booking, and driver verification. Supports Super Admin, Admin, Counter Operator, Manager, Driver, Protocol Officer & Devotee.

## Architecture (Current)
- **Frontend**: React 19 + React Router 7 + Tailwind + Recharts + html5-qrcode + sonner
- **Backend**: FastAPI + Motor (MongoDB) + JWT/bcrypt + qrcode
- **Auth**: **httpOnly cookies + CSRF token** (X-CSRF-Token header echo). Legacy `Authorization: Bearer` still accepted for server-to-server clients.
- **Aadhaar OCR**: **Real Gemini 2.5 Flash Vision** via Emergent LLM key (`EMERGENT_LLM_KEY`)
- **WhatsApp / Payment**: Pluggable services in `/app/backend/integrations.py`. Auto-activate when Twilio/Razorpay env keys are provided; otherwise transparent mock mode.

## Integrations (env-driven)
| Service | Real Provider | Env vars | Current Mode |
|---|---|---|---|
| WhatsApp | Twilio WhatsApp Business API | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` | Mock (log only) |
| Payment | Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Mock |
| Aadhaar OCR | Gemini 2.5 Flash | `EMERGENT_LLM_KEY` | **REAL** |

`GET /api/integrations/status` returns the runtime status.

## What's Implemented
### Iteration 1 (MVP)
- 7 role portals (Super Admin / Admin / Counter Op / Manager / Driver PWA / Protocol Officer PWA / Devotee)
- Devotee OTP + Aadhaar upload + booking flow + e-ticket
- Counter Operator spot booking + wristband print (Zebra HC100 sizes: S 17.1cm / M 18.7cm / L 21.3cm / XL 24.1cm)
- Manager Reprint & Protocol approval queues
- Driver PWA with camera + manual QR entry (UP/DOWN with reuse protection)
- Super Admin: users, counters, slots, shifts, vehicles, routes, wristband colors, fares, quotas, stock, DCR
- Reports & Analytics (A4 print), Audit Logs, WhatsApp Center, Notifications
- CMS: homepage/terms/privacy/contact + Announcements/News/FAQs/Banners/Gallery
- Public homepage with dynamic CMS content

### Iteration 2 (Hardening)
- ✅ **JWT → httpOnly cookies + CSRF token** (double-submit pattern with `secrets.compare_digest`)
- ✅ **Real Aadhaar OCR via Gemini 2.5 Flash** (with 5MB image guard + MIME validation)
- ✅ **Twilio WhatsApp** structure (env-based enable)
- ✅ **Razorpay payment** with `/api/payment/order` + `/api/payment/verify` (env-based enable, logs warning when mock mode is used)
- ✅ CORS reworked for credentialed requests (`allow_origin_regex` when `CORS_ORIGINS=*`)
- ✅ Circular import removed (`database.py` module)
- ✅ `seed()` split into `_seed_users / _seed_counters_and_slots / _seed_config / _seed_cms`
- ✅ React hook dependencies cleaned across 6 files (useCallback / useMemo)

## Test Results
- Iteration 1: 26/26 backend + 100% frontend flows
- Iteration 2: **39/39 backend** (26 regression + 13 new) + 100% frontend flows

## Backlog / P1
- Add real Twilio/Razorpay credentials to `.env` to go live on WhatsApp + payments
- Backup & Restore module
- Group Wristband Booking (5/10/20/50/100 in one click)
- Real-time driver manifest via WebSocket
- Multi-language public site (Telugu/Tamil/Hindi/English)
- Move `server.py` into router modules (`auth`, `bookings`, `config`, `cms`, `reports`) — file is 1116 lines

## Next Actions
1. Provide Twilio + Razorpay keys to activate live WhatsApp & payments
2. Group Booking one-click flow
3. Backup & Restore
4. Router-based refactor of server.py
