# Battery Vehicle Wristband Management System — PRD

## Original Problem Statement
Enterprise ERP + CMS platform for Temple Administration to manage Battery Vehicle bookings, Wristband issuance, QR verification, online payments, counter operations, stock management, protocol bookings, and driver verification. Supports Super Admin, Admin, Counter Operator, Manager, Driver, Protocol Officer & Devotee roles.

## User Choices (Iteration 1)
- Stack: React + FastAPI + MongoDB (Azure SQL deferred; APIs abstracted for future migration)
- Scope: Full system including CMS
- Integrations: **All MOCKED** — Payment, WhatsApp, OTP (`123456`), Aadhaar OCR
- Zebra HC100 Printer: Browser HTML preview matching wristband sizes (S 17.1cm / M 18.7cm / L 21.3cm / XL 24.1cm)
- Reports: A4 printable
- Mobile Apps: Responsive PWA (Driver + Protocol Officer + Devotee)
- Design: Temple heritage + enterprise ERP (Kumkum red / temple green / saffron palette, ChatGPT-style dark sidebar, IBM Plex + Cormorant Garamond fonts)

## Architecture
- **Backend** (`/app/backend`): FastAPI + Motor (async MongoDB) + JWT/bcrypt auth + qrcode
- **Frontend** (`/app/frontend`): React 19 + React Router 7 + Recharts + html5-qrcode + Sonner toasts + custom design system (index.css)
- **Auth**: Email/password JWT for staff; Mobile OTP for devotees; RBAC via `require_roles()`
- **Zebra HC100**: `WristbandPreview` component renders scaled HTML with size classes for CSS print

## User Personas
1. Super Admin — Full control; users, RBAC, config, reports, CMS
2. Admin — Ops monitoring, approvals, reports
3. Counter Operator — Spot booking, payment collection, printing, DCR
4. Manager — Protocol & reprint approvals, cancellations
5. Driver — QR wristband scanning (UP/DOWN), trip history (PWA)
6. Protocol Officer — Protocol booking requests (PWA)
7. Devotee — OTP register, Aadhaar upload, book journey, e-ticket

## What's Implemented (Iteration 1 · Jan 2026)
### Backend
- Auth: staff login, devotee OTP send/verify (`123456`), `/auth/me`, RBAC
- Users CRUD (super_admin only)
- Config CRUD: counters, journey slots, shifts, vehicles, routes, wristband colors, fares, quotas
- Booking lifecycle: online booking, spot booking, payment collect, print, cancel, wristband endpoint w/ QR PNG
- Protocol Officer requests → Manager approval → auto-creates Red wristband booking
- Reprint request → Manager approval → increments reprint_count
- QR verification for driver (UP/DOWN with double-use protection & cross-direction checks) + trip logs
- Stock (idempotent per counter+date) with balance computed
- DCR (Daily Collection Report) with cash/UPI/card/online + total & difference
- Reports summary + bookings-by-date + audit logs + WhatsApp mock log
- CMS pages (homepage/terms/privacy/contact), announcements, news, FAQs, banners, gallery
- Public endpoints: announcements, banners, news, FAQs, gallery, temple-info
- Audit logging on all critical actions
- Auto-seed: 6 users, 4 counters, 12 slots, 3 shifts, 10 vehicles, 7 colors, 5 fares, 4 CMS pages, 3 FAQs, 1 announcement

### Frontend
- Public homepage (`/`) — hero, announcements, wristband colors, FAQs, gallery, contact footer
- Staff login (`/login`) with 6 quick-access buttons
- Sidebar-based ERP shell (`/app/*`) with 25+ menu items, role-based menus, collapsible
- Dashboard — 8 stat cards + Bookings trend chart + Journey type bar chart
- All CRUD pages (counters, slots, shifts, vehicles, routes, colors, fares, quotas, users)
- Bookings list with search
- Counter Operator dashboard + Spot Booking form
- Print Wristband page with Zebra HC100 preview (4 sizes) + payment collection + reprint request
- Reprint & Protocol approval queues (Manager)
- Reports page in A4 print format
- Stock & DCR management pages
- Audit Logs, WhatsApp Center, Notifications, System Config, CMS
- Devotee OTP login → Profile (Aadhaar mock OCR upload) → Book Journey → My Trips → E-Ticket
- Driver PWA (`/driver`) — camera + manual QR entry, UP/DOWN toggle, trip history
- Protocol Officer PWA (`/protocol-officer`) — request form + status history

## Test Results (Iteration 1)
- Backend: 25/26 pytest passing → fixed stock endpoint KeyError → **26/26 now passing**
- Frontend: 100% of tested flows pass (role routing, dashboards, devotee flow, driver PWA, protocol PWA, homepage)

## Backlog / P1
- Real integrations: Razorpay/Stripe, Twilio WhatsApp, Aadhaar OCR, physical Zebra HC100 SDK
- Backup & Restore module (settings placeholder exists)
- Advanced quota enforcement at booking time
- Multi-language (Telugu/Tamil/Hindi/English) toggle on public site
- Devotee bulk group booking (5/10/20/50/100 wristbands in one click)
- Real-time notifications via SignalR/WebSocket
- Vehicle → Driver assignment UI
- Push-notification for driver on new manifest
- Full Backup/Restore CLI tool
- Azure SQL migration layer if user provides connection string later

## Next Actions
1. Optional integrations rollout (Razorpay, Twilio, real OCR)
2. Backup & Restore feature
3. Group booking one-click for large families/pilgrimages
4. Refine mobile UX for slower devices
