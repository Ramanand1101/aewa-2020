# AEWA Website — Full-Stack Audit Report

| | |
|---|---|
| **Audited commit** | `b01237c` (branch `main`) |
| **Audit date** | 26 Oct 2026 |
| **Live site** | https://aewa-2020-3v1d.vercel.app/ (frontend) · `api.aewa2020.org.in` (backend) |
| **Method** | Static review of every backend route, middleware, library, and Prisma model; review of frontend routes, components, and data flows; a local production build; `npm audit`; read-only HTTP header checks against the live site |
| **Scope limits** | No production data was read or written. No exploit was run against production. No browser automation. Findings marked *Confirmed* come from source code; whether they are exploitable in production depends on the deployed version matching this commit (see §23). |

> These are heuristic, evidence-based assessments. They are not a formal security certification or penetration test.

---

## 1. Executive Summary

AEWA is a full-stack membership and welfare platform. A Next.js 14 frontend on Vercel talks to a standalone Express + Prisma API on a VPS behind Nginx, backed by Supabase Postgres and Supabase Storage. The feature set is large and largely real: registration with payment-screenshot OCR, member dashboards, renewals, campaigns with guest donations, Sahyog/Kanyadan schemes, a district/division/state-scoped admin panel, officials directory, gallery, awareness posts, and bilingual (Hindi/English) content. The production build succeeds.

The main risk is **server-side authorization and business-rule enforcement**. Several rules are enforced only in the browser, and the generic "update user" endpoint accepts almost any field. **The four most serious confirmed issues:**

1. **Admins can grant themselves every permission and move their own jurisdiction** (`PATCH /api/users/:id` on their own record) — [SEC-01](#sec-01).
2. **Members can edit protected fields on their own record**, including `validUntil`, `membershipId`, posting district, and the stored duplicate-payment candidates — [SEC-02](#sec-02).
3. **Any logged-in account, including an unapproved registrant, can activate itself** by submitting a "vyawastha" payment with any transaction ID and any amount. The server sets `status: "active"` with no fee or approval check — [SEC-03](#sec-03).
4. **All Kanyadan applications are readable without logging in** (`GET /api/kanyadan`), including applicant and daughter names — [SEC-04](#sec-04).

There are also two business-logic defects that hit ordinary members:

- **Membership IDs come from a row count**, so after any member is deleted, every later registration in that category fails — [BUG-01](#bug-01).
- **A renewal paid in November only runs to the same 30 November**, which contradicts the published Niyamawali rule that paying in November covers the full year — [BUG-02](#bug-02).

**Findings by priority** (master table, §18): **P0 = 4, P1 = 8, P2 = 22, P3 = 16** (50 total).

No automated tests, lint configuration, or CI exist, so none of the above is covered by regression tests.

### Remediation status — P0 findings (updated 26 Oct 2026)

SEC-01 to SEC-04 are **fixed in the working tree. They are not committed and not deployed.** Production is unchanged until the backend on the VPS and the Vercel frontend are redeployed.

| Finding | Status | Verified by |
|---|---|---|
| [SEC-01](#sec-01) | Fixed (uncommitted) | 8 tests in `backend/test/security.test.js` ("SEC-01" suite) |
| [SEC-02](#sec-02) | Fixed (uncommitted) | 10 tests ("SEC-02" suite) |
| [SEC-03](#sec-03) | Fixed (uncommitted) — pending-review workflow | 10 tests ("SEC-03" suite) |
| [SEC-04](#sec-04) | Fixed (uncommitted) | 6 tests ("SEC-04" suite) |

**Evidence:**

- `npm test` in `backend/`: **34 / 34 pass**.
- The same tests run against the original code with the fixes stashed: **27 / 34 fail**, and every suite fails. This shows the tests detect the vulnerabilities.
- `next build`: **compiles**.
- Lint: **BLOCKED**, because no ESLint config exists.

The tests run the real Express routers against an in-memory Prisma stand-in (`backend/test/helpers/`). They use no database, no network, and no real member data. They don't exercise Prisma or Postgres behaviour itself; see each finding's remaining-risk note.

### Remediation status — follow-up round (updated 26 Oct 2026)

All of this is **uncommitted and not deployed**. Deployment steps: `docs/aewa-deployment-checklist.md`. Open policy questions: `docs/aewa-business-decisions.md`.

**Current verification:**

- Backend `npm test`: **66 / 66 pass** (34 from the P0 round, 29 in `test/remediation.test.js`, and 3 in `test/server.test.js`). The last file boots the real `server.js`, with the DB and `.env` stubbed, to check CORS and rate-limit wiring.
- Against the original code, 17 of the 29 remediation tests fail, as do all 3 wiring tests.
- `next build`: compiles. Lint: BLOCKED (no ESLint config).
- `npm audit`: unchanged, because nothing has been upgraded yet.

**Limits of that verification:** all tests use an in-memory Prisma stand-in. **Real Postgres behaviour is not verified**, in particular `$transaction` atomicity and rollback, the real unique-index error shape behind the membership-ID retry, and `startsWith` and `insensitive` matching.

| Finding | Classification | What changed (or why not) | Evidence |
|---|---|---|---|
| Kanyadan admin `PATCH /:id` | **Fixed** | Allow-list `status` / `amountSanctioned` / `remarks`, each validated. Identity, daughter, and district are refused with 403. Existing role, permission, and scope checks kept. | `kanyadan.routes.js`; "Kanyadan admin edit" tests |
| [SEC-05](#sec-05) | **Fixed** (P0 round) | Applicant allow-list on create | SEC-04 suite |
| [SEC-06](#sec-06) | **Partially fixed** | Renewal amount is now checked against the fee on the server, and the OCR flag never activates anything. Registration still stores the client's amount and OCR flag, but registration needs admin approval anyway. | SEC-03 suite |
| [SEC-07](#sec-07) | **Partially fixed** | `requireAuth` / `attachUser` re-read the role from the DB on every request, so a deleted account's token gets 401. Still open: the 30-day lifetime, and a password change doesn't revoke existing tokens (needs a `tokenVersion` column). | SEC-07 tests |
| [SEC-08](#sec-08) | **Fixed** (config to verify) | Only `CORS_ORIGINS` plus the project's production URL. Previews are opt-in; localhost only outside production. | `config/cors.js`; SEC-08 + wiring tests |
| [SEC-09](#sec-09) | **Fixed in code**; Nginx config to verify | `trust proxy` = loopback (configurable, never `true`). Limits on login (failures only), registration, transaction check, payment submission, bank verify, contact, and newsletter. | `middleware/rateLimits.js`; SEC-09 + wiring tests |
| [SEC-11](#sec-11) | **Partially fixed** | Rate limits plus length caps. A guest receipt can still be sent to any address, within the limit. | SEC-11 + wiring tests |
| [SEC-12](#sec-12) | **Confirmed — blocked on decision** | Changing public totals is a policy choice | business-decisions doc |
| [SEC-13](#sec-13) | **Fixed** | Payment history needs the `members` or `users-list` permission, and the member must be in scope | SEC-13/14 tests |
| [SEC-14](#sec-14) | **Fixed** | `/admin/all`, `/admin/pending`, `/admin/summary`, and other members' `GET /:id` need `members` or `users-list` | SEC-13/14 tests |
| [SEC-18](#sec-18) | **Partially fixed** | Uploads accepted only if the file bytes are JPEG, PNG, WebP, GIF, or AVIF (SVG and HTML refused, 400). **Public bucket unchanged**: needs a Supabase policy change plus signed URLs (external configuration, out of scope). | SEC-18 test |
| [SEC-19](#sec-19) | **Confirmed — not upgraded** | Proposal below. Nothing installed. | `npm audit` re-run |
| [BUG-01](#bug-01) | **Fixed** | Next ID is the highest existing number + 1, retried on a unique conflict, so existing IDs are untouched. A duplicate email, phone, or PAN is now 409 instead of 500. | BUG-01 tests (after deletion, concurrent, lost race) |
| [BUG-02](#bug-02) | **Blocked on decision** | Options are in the business-decisions doc, decision 1 | — |
| [BUG-03](#bug-03) | **Fixed** (no new powers granted) | Sidebar hides super-admin-only areas. `PERMISSION_KEYS` is trimmed to the six enforced areas. | `admin/layout.js`, `middleware/auth.js` |
| [BUG-04](#bug-04) | **Fixed (interim)** | Delete refuses with 409 when the member has payments ("suspend instead"); the script does the same. A true soft-delete needs a schema migration (a `deleted` status, or `onDelete: SetNull` on `Payment.user`), which is not done. | BUG-04 tests |
| [BUG-05](#bug-05) | **Fixed** | Webhook matches the UTR against the chosen ID **and** the OCR candidates | BUG-05 tests |
| [DEP-01](#dep-01) | **Partially fixed** | 66 automated tests (`npm test`). Still no CI or lint. | — |

**SEC-19 dependency proposal** (not applied; needs approval, then `npm audit` re-run and full tests):

| Package | Now | Proposed | Type | Risk |
|---|---|---|---|---|
| `express` (backend) | 4.21.0 | 4.22.3 | minor | Low. Fixes body-parser, path-to-regexp, qs, cookie. |
| `proxy-addr` (backend, transitive) | 2.0.7 | latest 2.0.x via `npm audit fix` | patch | Low. **Do this with the deploy**: its advisory concerns trust-proxy matching, which is now enabled. |
| `morgan` (backend) | 1.10.0 | 1.12.1 | minor | Low. Fixes log forging and on-headers. |
| `@supabase/supabase-js` (backend) | 2.45.4 | 2.118.0 | minor | Medium. Large jump; re-test uploads and deletes. |
| `dompurify` (frontend, via `jspdf`) | ≤3.4.16 | via `npm audit fix` | transitive | Low. Re-test receipt and ID-card PDFs. |
| `source-map-js` (frontend, transitive) | 1.2.1 | via `npm audit fix` | patch | Low |
| `next` (frontend) | 14.2.35 (latest 14.x) | 16.x | **major** | High: App Router and React changes. Plan separately with a full regression pass. |

### Remediation status — third round (updated 26 Oct 2026)

Committed separately on `fix/aewa-security-audit`, after `b373004`. **Not pushed or deployed.**

**Current verification:**

- Backend `npm test`: **84 / 84 pass**, adding 18 in `test/hardening.test.js`. Against the `b373004` code, 15 of those 18 fail; the 3 that pass are positive-path checks.
- Frontend `npm test`: **7 / 7 pass** (new `test/security-headers.test.js`).
- `next build`: compiles. Lint: BLOCKED (no ESLint config).
- **Real-browser CSP check:** headless Chrome over the DevTools protocol, against `next start`. 0 violations on 11 pages. A negative control with a strict policy *did* report violations, so the checker works. Tesseract OCR ran under the production CSP with 0 violations and read "2099" correctly.

| Finding | Classification | What changed | Evidence |
|---|---|---|---|
| [SEC-06](#sec-06) | **Fixed** | Registration: amount must be ≥ the configured joining fee and ≤ ₹10,00,000; screenshot must be a URL from this API's own `payment-screenshots/` folder (`isOwnPaymentScreenshotUrl`); only a literal `true` counts as an OCR hint. Donations, renewals, and guest donations get the same screenshot and amount checks. Admin and member screens now label OCR as "payer's device, not a verification" and show "Verified" only for bank-confirmed payments. | hardening tests "SEC-06" |
| [SEC-07](#sec-07) | **Fixed** | Tokens carry a fingerprint of the current password hash (`pv`), checked on every request. Changing the password, or an admin reset via script, revokes all older tokens, and `change-password` returns a fresh token that the dashboard stores. Lifetime is 7 days (`JWT_EXPIRES_IN` to override). **Tokens issued before this deploy have no `pv`, so every user must log in once after deploying.** | hardening tests "SEC-07" |
| [SEC-11](#sec-11) | **Fixed** | Besides the rate limits, an immediate guest receipt goes to each address at most once per 24 h (case-insensitive). Donations are still recorded. | hardening tests "SEC-11" |
| [SEC-16](#sec-16) | **Fixed** | `frontend/security-headers.js` via `next.config.js`: an **enforced** CSP (frame-ancestors `'none'`, object-src `'none'`, scripts only from self, inline, and jsDelivr for OCR), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. `CSP_REPORT_ONLY=true` at build time is an escape hatch. `'unsafe-inline'` scripts remain, because static Next pages have no nonce. | frontend tests; browser CSP check |
| [SEC-18](#sec-18) | **Plan written, not implemented** | `docs/aewa-sec18-private-screenshots-plan.md`. Needs a new private bucket (the current bucket also holds public website images), additive schema columns, a migration script, and approvals. | — |
| [SEC-19](#sec-19) | **Backend fixed; frontend partially mitigated** | Backend: `express` 4.22.3, `morgan` 1.12.1, `@supabase/supabase-js` 2.50.0 (smallest fixing version), `proxy-addr` 2.0.8 → **`npm audit`: 0 vulnerabilities**. Frontend: `dompurify` 3.4.17 and `source-map-js` 1.2.2 via the non-forced `npm audit fix`. The Next image optimizer is **disabled** (`images.unoptimized`, no `remotePatterns`; `/_next/image` → 404), which removes the RCE and DoS advisories that are reachable through it. **Still open: `next` 14.2.35 (critical/high) and its bundled `postcss`**, fixable only by Next ≥15.5.28/16, a major upgrade. The remaining advisories mostly concern features this site doesn't use (Server Actions, middleware, rewrites, i18n Pages Router, custom servers, Windows hosting); RSC DoS and cache-poisoning advisories still apply. `postcss` only processes the site's own CSS at build time. | `npm audit` before/after; Supabase SDK URL-format check |

---

## 2. Project Overview

- **Purpose (from site copy):** a registered association (Reg. No. shown in the site header) that gives members financial help on sudden death, serious illness, and daughters' marriages (Kanyadan), funded by annual "vyawastha shulk" and member contributions.
- **Repository layout:**

```
nsct-app/
  backend/   Express API (server.js, src/routes/*, src/lib/*, prisma/schema.prisma, scripts/*)
  frontend/  Next.js App Router (src/app/*, src/components/*, src/lib/*, public/*)
  docs/      (this report)
```

- **Size:** about 4.2k lines of backend JS (routes, libs, and scripts) and about 14.5k lines of frontend JS. There are 42 page routes plus `/_not-found`.
- **Docs status:** `README.md`, `backend/README.md`, and `frontend/README.md` still describe the old "NSCT / MongoDB / Cloudinary" stack and an old endpoint list. They are **stale** (see [DEP-04](#dep-04)).

---

## 3. Technology Stack

| Area | Discovered | Evidence |
|---|---|---|
| Frontend framework | Next.js **14.2.35** (App Router), React 18.3.1 | `frontend/package.json` |
| Backend framework | Express **4.21.0** on Node | `backend/package.json`, `backend/server.js` |
| Language | JavaScript (no TypeScript) | all sources |
| Styling | Tailwind CSS 3.4.13 + global component classes | `frontend/tailwind.config.js`, `src/app/globals.css` |
| Fonts | 4 Google font families via `next/font` | `src/app/layout.js:9-25` |
| Database | PostgreSQL (Supabase) via **Prisma 5.19.1**, schema applied with `prisma db push` (no migrations folder) | `backend/prisma/schema.prisma`, `backend/package.json` scripts |
| File storage | Supabase Storage (service-role key, public bucket URLs) | `backend/src/config/storage.js`, `supabase.js` |
| Auth | Email/phone + password (bcrypt, cost 10); JWT (30-day) stored in browser `localStorage`, sent as a Bearer header | `auth.routes.js:30-32`, `frontend/src/lib/api.js:7-29` |
| Email | Nodemailer via a Gmail app password | `backend/src/lib/mailer.js` |
| OCR | `tesseract.js` 7 in the browser | `frontend/src/components/PaymentProofUpload.js` |
| PDF | `pdfkit` (backend receipts), `jspdf` (frontend receipts/ID card) | `backend/src/lib/receiptPdf.js`, `frontend/src/lib/receipt.js` |
| Bank verification | Android "SMS to webhook" → `/api/bank-sms/webhook` (shared secret) | `bankSms.routes.js` |
| State/data fetching | React `useState`/`useEffect` + `fetch` wrapper; one `LanguageContext`; one `MemberContext` | `src/lib/api.js`, `src/lib/LanguageContext.js`, `app/dashboard/layout.js` |
| PWA | Manifest + hand-written service worker | `public/manifest.webmanifest`, `public/sw.js` |
| Hosting | Frontend on Vercel; API on a VPS behind Nginx 1.24 with TLS | `.vercel/project.json`; live `Server: nginx/1.24.0 (Ubuntu)` header |
| Tests / lint / CI | **None** (no test files, no ESLint config, no `.github/`) | repository scan |

---

## 4. Architecture and Data Flow

```mermaid
flowchart LR
  B[Browser — Next.js client pages<br/>JWT in localStorage] -- HTTPS JSON + Bearer --> N[Nginx on VPS]
  N --> E[Express API<br/>helmet, cors, rate-limit on /api/auth]
  E -- Prisma --> P[(Supabase Postgres)]
  E -- service-role key --> S[(Supabase Storage<br/>public bucket)]
  E -- SMTP --> G[Gmail]
  A[Android SMS-forwarder] -- x-webhook-secret --> E
  B -- direct image URLs --> S
  B -- tesseract.js OCR runs locally --> B
```

Almost every page is a client component (`"use client"`). The only exception is `/offline`. Pages render a shell and then fetch data from the API in `useEffect`. Access control on the frontend (dashboard gate, admin sidebar) is cosmetic. **The API is the only real security boundary.**

**Registration and payment flow (as implemented):**

```mermaid
sequenceDiagram
  participant U as Payer (browser)
  participant API as Express API
  participant DB as Postgres
  U->>API: POST /api/upload/payment-screenshot (no auth)
  API-->>U: public image URL
  U->>U: tesseract OCR → txn ID + amount (client-side)
  U->>API: GET /api/auth/txn-available?txnId=
  U->>API: POST /api/auth/register {form, paymentAmount, paymentOcrVerified}
  Note over API: trusts client amount and OCR flag,<br/>membershipId = count(userType)+1000
  API->>DB: create User(status=pending) + Payment(registration)
  API-->>U: JWT (30d)
  Note over U,API: Admin later PATCHes status=active<br/>— or the member POSTs a "vyawastha" payment,<br/>which sets status=active directly (SEC-03)
```

---

## 5. Complete Route Inventory

### 5.1 Frontend routes (`frontend/src/app`)

Auth column: **Public**, **Login** (client-side redirect if no token), **Member** (login plus an `active` or lapsed status gate in `dashboard/layout.js:102-104`), **Admin** (client-side role check in `admin/layout.js:87-116`). The real enforcement happens in the API.

| Route | Purpose | Main API calls | Auth | Status |
|---|---|---|---|---|
| `/` | Home: hero, campaigns, about, causes, awareness, gallery, updates, India map, stats | `home-content`, `stats`, `campaigns`, `awareness`, `gallery`, `locations/states`, `site-slides` | Public | A |
| `/about` | About, objectives, gallery slider | `home-content`, `site-slides` | Public | A |
| `/vyawastha-shulk` | Fee rules and category list | `payment-config`, `designations` | Public | A |
| `/sahyog` | Sahyog cases and year registers | `sahyog`, `sahyog-registers` | Public | A |
| `/officials` | Officials directory and leadership carousels | `officials`, `official-categories`, `locations/*` | Public | A |
| `/niyamawali` | Rules (static copy) | — | Public | A (static) |
| `/contact` | Contact form | `POST contact`, `locations/*` | Public | A |
| `/kanyadan` | Scheme info + application form | `POST kanyadan` (needs login; fails with 401 otherwise) | Public page / Login API | C (see [OE-11](#oe-11)) |
| `/register` | Member registration with payment OCR | `locations/*`, `designations`, `upload/payment-screenshot`, `auth/txn-available`, `bank-sms/verify`, `auth/register` | Public | A (with [SEC-06](#sec-06)) |
| `/login` | Login | `auth/login` | Public | A |
| `/donate/[id]` | Campaign donation (member or guest) | `campaigns/:id`, `payment-config`, `payments` / `payments/guest` | Public | A |
| `/offline` | PWA offline fallback | — | Public | A |
| `/dashboard` | Profile, receipt, ID card | `auth/me` | Member | A |
| `/dashboard/edit` | Edit profile | `PATCH users/:id` | Member | A ([SEC-02](#sec-02)) |
| `/dashboard/password` | Change password | `auth/change-password` | Member | A |
| `/dashboard/campaigns` | Active campaigns | `campaigns` | Member | A |
| `/dashboard/donation` | Submit a donation proof | `payments` | Member | A |
| `/dashboard/sahyog` | Own donation history | `payments/mine?purpose=donation` | Member | A |
| `/dashboard/kanyadan` | Own Kanyadan applications | `kanyadan?membershipId=`, `POST kanyadan` | Member | A ([SEC-04](#sec-04)) |
| `/dashboard/vyawastha` + `/add` | Renewal history / submit renewal | `payment-config`, `payments`, `PATCH users/:id` | Member (lapsed allowed) | A ([SEC-03](#sec-03), [BUG-02](#bug-02)) |
| `/admin` | Overview stats | `stats/admin/overview` | Admin | A |
| `/admin/members` | Approve or suspend members | `users/admin/*`, `PATCH users/:id` | Admin + `members` perm (UI only) | A |
| `/admin/users-list` | Full member table, payments, receipts | `users/admin/all`, `payments/user/:id` | Admin + `users-list` (UI) | A |
| `/admin/sahyog`, `/admin/sahyog-list` | Sahyog CRUD, bulk import | `sahyog*` | Admin + perm | A |
| `/admin/registers` | Year registers | `sahyog-registers*` (API: super_admin only) | Admin + `sahyog-list` (UI) | D for non-super ([BUG-03](#bug-03)) |
| `/admin/kanyadan` | Kanyadan review | `kanyadan`, `PATCH kanyadan/:id` | Admin + perm | A |
| `/admin/campaigns` | Campaign CRUD and donor list | `campaigns/admin/all`, CRUD | Admin + perm | A |
| `/admin/messages` | Contact inbox | `contact` (API: super_admin) | Admin + `messages` (UI) | D for non-super |
| `/admin/gallery` | Gallery CRUD | `gallery*` (API: super_admin) | Admin + `gallery` (UI) | D for non-super |
| `/admin/payments` | Fees, bank details, QR | `payment-config*` (API: super_admin) | Admin + `payments` (UI) | D for non-super |
| `/admin/newsletter` | Subscribers | `newsletter` (API: super_admin) | Admin + `newsletter` (UI) | D for non-super |
| `/admin/locations` | Districts and divisions | `locations/admin/*` (API: super_admin) | Admin + `locations` (UI) | D for non-super |
| `/admin/access`, `/home-edit`, `/officials`, `/officials/arrange`, `/designations`, `/awareness` | Super-admin tools | respective routes | super_admin | A |

Status codes follow Part 3: **A** = fully implemented and connected to its service, **C** = partially implemented, **D** = broken based on available evidence. **No custom `not-found.js` or `error.js` exists**; Next's default 404 is served (verified live: `/this-page-does-not-exist` → 404).

### 5.2 Backend endpoints (`backend/src/routes`, mounted in `server.js:76-96`)

| Mount | Method · Path | Auth (as coded) | Notes |
|---|---|---|---|
| `/api/auth` | POST `/register`, POST `/login` | Public | Rate limit 50 per 15 min ([SEC-09](#sec-09)) |
| | GET `/me`, POST `/change-password` | Login | |
| | GET `/txn-available` | Public | Txn-ID usage oracle ([SEC-10](#sec-10)) |
| `/api/users` | GET `/` | Public | Active-member directory |
| | GET `/admin/all`, `/admin/pending`, `/admin/summary` | Admin role + scope | No permission check |
| | GET `/admin/team`, PATCH `/:id/permissions`, DELETE `/:id` | super_admin | DELETE removes payments ([BUG-04](#bug-04)) |
| | GET `/:id`, PATCH `/:id` | Self, or admin in scope | **[SEC-01](#sec-01), [SEC-02](#sec-02), [SEC-14](#sec-14)** |
| | POST `/` | Admin role | Unused and cannot succeed ([BUG-13](#bug-13)) |
| `/api/payments` | POST `/` | Login | **[SEC-03](#sec-03)** |
| | POST `/guest` | Public | [SEC-11](#sec-11), [SEC-12](#sec-12) |
| | GET `/mine` | Login | |
| | GET `/user/:userId` | Admin role (no scope) | [SEC-13](#sec-13) |
| `/api/payment-config` | GET `/` | Public | Exposes bank/UPI details (intended) |
| | PUT `/`, POST `/qr` | super_admin | |
| `/api/kanyadan` | GET `/` | **Public** | **[SEC-04](#sec-04)** |
| | POST `/` | Login | [SEC-05](#sec-05) |
| | PATCH `/:id` | Admin + `kanyadan` + scope | |
| | DELETE `/:id` | super_admin | |
| `/api/sahyog` | GET `/` | Public (scoped for admins) | [BUG-09](#bug-09) |
| | POST `/`, POST `/bulk`, PATCH `/:id` | Admin + `sahyog` + scope | |
| | DELETE `/:id` | super_admin | |
| `/api/bank-sms` | POST `/webhook` | Shared secret header | |
| | POST `/verify` | Public | [PERF-03](#perf-03) |
| | GET `/` | super_admin | |
| `/api/campaigns` | GET `/`, GET `/:id` | Public | Totals include unverified amounts |
| | GET `/admin/all` | Admin + `campaigns` + scope | |
| | POST, PATCH, DELETE | super_admin | |
| `/api/upload` | POST `/` | Login | Caller-chosen folder (sanitised) |
| | POST `/payment-screenshot` | Public, 20 per 15 min | [SEC-18](#sec-18) |
| `/api/contact` | POST `/` | Public | [SEC-11](#sec-11) |
| | GET, PATCH, DELETE | super_admin | |
| `/api/newsletter` | POST `/` | Public | |
| | GET, DELETE | super_admin | |
| `/api/stats` | GET `/` | Public | |
| | GET `/admin/overview` | Admin + scope | |
| `/api/locations` | GET `/states`, `/divisions`, `/districts`, `/districts/:id/blocks` | Public | |
| | admin CRUD | super_admin | |
| `/api/gallery`, `/site-slides`, `/home-content`, `/sahyog-registers`, `/officials`, `/official-categories`, `/designations`, `/awareness` | GET (public) | Public | |
| | writes | super_admin | |
| — | GET `/health` | Public | |

---

## 6. Page-by-Page Feature Breakdown

Only noteworthy behaviour is listed. Layout and markup details are in the source files named.

- **Home (`app/page.js`):** the hero has three feature cards and an install-app card. It shows member count from `/api/stats` (active members only) and a **hardcoded "100%" transparency stat** (`app/page.js:236`). Below are active campaigns, the admin-editable About/Causes block (from `HomeContent`), the Awareness section, Gallery, Latest updates, an India map (states come from the DB, plus a 9-state floor, `page.js` `NETWORK_BASE_STATES`), and a user-type selector.
- **Register (`app/register/page.js`):** a long single-page form. Designation typeahead auto-sets the category. A state → district → block cascade follows. Payment proof uses OCR auto-fill with an amount lock. Client-side checks cover: the amount is not below the fee, the transaction ID is not a duplicate, and terms are accepted (`register/page.js:160-202`). **The server does not repeat the amount check** ([SEC-06](#sec-06)).
- **Dashboard (`app/dashboard/*`):** the layout gates on `status === active`, or a lapsed `pending` with past `validUntil` (`dashboard/layout.js:102-104`). Profile, receipt, and ID-card downloads use jsPDF.
- **Admin (`app/admin/*`):** the sidebar is filtered by role and `permissions` (`admin/layout.js:26-38`). Several permission-gated pages call super_admin-only APIs ([BUG-03](#bug-03)).
- **Officials:** the public directory includes officials' phone, WhatsApp, and email ([SEC-22](#sec-22)).
- **Donate (`app/donate/[id]`):** members and guests can donate. Guest donations require name, phone, and email, and send a receipt email immediately.

---

## 7. User Journey Documentation

| Journey | Steps (as implemented) | Gaps |
|---|---|---|
| **New member** | 1. Fill the form. 2. Upload a screenshot (public endpoint). 3. OCR fills txn ID and amount. 4. Submit. 5. Account created as `pending` with a JWT. 6. Dashboard shows a "pending approval" screen. 7. Admin approves (`PATCH status=active`), which sends a welcome email. | Amount and OCR flags are trusted from the client ([SEC-06](#sec-06)). The member can skip approval via a renewal POST ([SEC-03](#sec-03)). ID collisions after deletes ([BUG-01](#bug-01)). |
| **Login / logout** | Email or phone + password → JWT in localStorage → redirect to `/admin` or `/dashboard`. Logout clears localStorage. | No forgot-password flow (an admin must run `scripts/reset-password.js`) ([FEAT-01](#feat-01)). Tokens live for 30 days and can't be revoked ([SEC-07](#sec-07)). Login reveals whether an account exists ([SEC-10](#sec-10)). |
| **Annual renewal** | Lapsed member (`pending` + past `validUntil`) → `/dashboard/vyawastha/add` → payment proof → `POST /api/payments {purpose: vyawastha}` sets `status=active` and `validUntil = next 30 Nov` → `PATCH users/:id {lastContributionAt}`. | No fee check and no review ([SEC-03](#sec-03)). Cycle date wrong for November payments ([BUG-02](#bug-02)). Two non-atomic calls ([BUG-07](#bug-07)). |
| **Campaign donation** | `/donate/[id]` → proof → `POST /api/payments` (member) or `/guest` → receipt email → appears in campaign "raised" total immediately. | Unverified amounts are counted publicly ([SEC-12](#sec-12)). Guest endpoint can be abused to send email ([SEC-11](#sec-11)). |
| **Bank verification** | SMS forwarder → webhook → match `transactionId` + amount → mark verified + email. | Matches only the chosen ID, not stored candidates ([BUG-05](#bug-05)). Webhook secret is absent from local `.env`, so whether it is set in production is unknown ([SEC-20](#sec-20)). |
| **Kanyadan** | Member submits from the dashboard (own name and ID) or from the public `/kanyadan` page (free-text membership ID) → admin reviews → status email. | Anyone can read all applications ([SEC-04](#sec-04)). Status and amount can be set by the applicant ([SEC-05](#sec-05)). |
| **Admin approval** | Team admin → Members → approve. | Approval works even without the `members` permission ([SEC-14](#sec-14)). |

---

## 8. Functional Implementation Status

| Feature | Class | Evidence |
|---|---|---|
| Registration + payment proof + OCR | **A** (integrity gaps) | `auth.routes.js:50-235`, `PaymentProofUpload.js` |
| Login / change password | **A** | `auth.routes.js:237-299` |
| Forgot / reset password | **F** (script only) | `backend/scripts/reset-password.js`; no UI or route |
| Member approval / suspension | **A** | `users.routes.js:201-254`, `admin/members` |
| Annual renewal (vyawastha) | **C** — works, but auto-activates without checks and has a wrong cycle date | [SEC-03](#sec-03), [BUG-02](#bug-02) |
| Donations / campaigns / guest donations | **A** | `payments.routes.js`, `campaigns.routes.js` |
| Bank-SMS auto-verification | **G** — needs the production secret and device; matching is limited | `bankSms.routes.js` |
| Sahyog cases, registers, public list | **A** (registers admin page **D** for non-super admins) | [BUG-03](#bug-03) |
| Kanyadan | **A** functionally, insecure | [SEC-04](#sec-04), [SEC-05](#sec-05) |
| Officials directory + arrange | **A** | `officials.routes.js` |
| Gallery / slides / home edit / awareness / designations | **A** (super_admin) | respective routes |
| District / division / state scoping | **A** for list and filter routes; **bypassable** via [SEC-01](#sec-01) | `districtScope.js` |
| Permission system | **C** — enforced on some routes only; UI grants permissions the API ignores | [SEC-14](#sec-14), [BUG-03](#bug-03) |
| Contact / newsletter | **A** | `contact.routes.js`, `newsletter.routes.js` |
| Admin "create member" API | **D / E** — no caller, and cannot succeed | [BUG-13](#bug-13) |
| PWA / offline | **A** | `public/sw.js`, `PWARegister.js` |
| Unused components (`HeroCarousel` and others) | **E** | [OE-01](#oe-01) |
| Testimonials copy (`home.testimonials.*`) | **E** — keys exist but are not rendered | `translations.js` |

Classes: A fully implemented · B frontend-only · C partial · D broken · E unused · F not implemented · G cannot verify.

---

## 9. Bugs and Logical Loopholes

<a id="bug-01"></a>

### BUG-01 — Membership ID generated from a row count

- **Status:** Confirmed (code).
- **Location:** `backend/src/routes/auth.routes.js:120-130`.
- **What happens:** the ID is `AEWA-{type}-{count(userType)+1000}`. `membershipId` is `@unique` (`schema.prisma:143`). After any member of a category is hard-deleted (`users.routes.js:257-263`, `scripts/delete-user.js`), the count drops and the next generated ID equals an existing one. Prisma then throws P2002, and the user sees "सर्वर त्रुटि". This repeats for **every** later registration in that category until the count catches up again. Two simultaneous registrations hit the same collision.
- **Fix:** use a DB sequence per category, or `max(seq)+1` inside a transaction with retry on P2002. Return a clear 409 on unique violations.

<a id="bug-02"></a>

### BUG-02 — November renewals expire the same month

- **Status:** Confirmed (code vs published copy).
- **Location:** `backend/src/lib/membership.js:6-10` (used at `payments.routes.js:99` and `auth.routes.js:165`).
- **What happens:** the code returns 30 Nov of the *current* year for any date ≤ 30 Nov. A member who renews or joins in November, as `niyamawali.r2` and `vyawastha.intro` (`translations.js:627, 646`) instruct "for the full year (365 days)", is covered only until that 30 November. The member is then moved back to `pending` on 1 December.
- **Fix:** define the renewal window, for example "payments from 1 Nov roll to next year's 30 Nov". Confirm the exact rule with the organisation first.

<a id="bug-03"></a>

### BUG-03 — Permissions the UI grants but the API refuses

- **Status:** Confirmed.
- **Location:** `admin/layout.js:31-38` grants sidebar access by permission (`gallery`, `payments`, `newsletter`, `locations`, `messages`, and `sahyog-list` for Registers).
- **What happens:** the backing routes are `super_admin` only (`gallery.routes.js:9`, `payment.routes.js:9`, `newsletter.routes.js:26`, `locations.routes.js:44+`, `contact.routes.js:42`, `registers.routes.js:7`). A team admin given these permissions sees pages that fail with 403.
- **Fix:** either use `requirePermission(key)` on those routes, or stop offering those keys in Access Control.

<a id="bug-04"></a>

### BUG-04 — Deleting a member deletes their payment records

- **Status:** Confirmed.
- **Location:** `users.routes.js:257-263`.
- **What happens:** `payment.deleteMany({userId})` runs before the user is deleted. Financial history and receipt serial numbers (`srNo`) disappear, leaving gaps in the receipt sequence.
- **Fix:** soft-delete users (status `deleted`), or keep payments with `userId = null` plus snapshot fields.

<a id="bug-05"></a>

### BUG-05 — Bank-SMS matching ignores OCR candidates

- **Status:** Confirmed (code); practical impact needs verification.
- **Location:** `bankSms.routes.js:54-84`.
- **What happens:** matching compares the SMS UTR only with `User.paymentTransactionId` / `Payment.transactionId`. The UPI app's own transaction ID (for example a PhonePe "T…" ID) is not the bank UTR. Since commit `b01237c`, the form **auto-fills the labelled "Transaction ID"**, so the UTR often ends up only in `*Candidates`, which are never matched. Bank verification then never fires for those payments.
- **Fix:** also match `paymentTransactionIdCandidates` / `transactionIdCandidates` (`hasSome: [utr]`). Optionally prefer a 12-digit UTR when auto-filling.

<a id="bug-06"></a>

### BUG-06 — Transaction-ID uniqueness is check-then-insert

- **Status:** Confirmed.
- **Location:** `txnDuplicate.js:40-71`; `Payment.transactionId` is not unique (`schema.prisma:502`).
- **What happens:** two concurrent submissions with the same ID both pass the check.
- **Fix:** add a unique index, or a normalised `txn_tokens` table with a unique constraint.

<a id="bug-07"></a>

### BUG-07 — Renewal is two non-atomic requests

- **Status:** Confirmed.
- **Location:** `dashboard/vyawastha/add/page.js:103-117`.
- **What happens:** the payment POST is followed by a separate user PATCH. If the PATCH fails, the user sees an error even though the payment and activation were already saved.
- **Fix:** set `lastContributionAt` server-side inside `POST /api/payments`.

<a id="bug-08"></a>

### BUG-08 — Registration validation gaps return 500 instead of 400

- **Status:** Confirmed.
- **Location:** `auth.routes.js:60-99`.
- **What happens:** there is no email format check, no `gender` enum check, no `dob` validity check, no `postingDistrict`/`postingBlock` existence check, and no length limits. Bad values reach Prisma and return a generic 500.
- **Fix:** add schema validation (for example zod) on every write route.

<a id="bug-09"></a>

### BUG-09 — Sahyog total ignores filters

- **Status:** Confirmed.
- **Location:** `sahyog.routes.js:20-23`.
- **What happens:** the `aggregate` call has no `where`, so a scoped admin, or a filtered view, sees the global total.

<a id="bug-10"></a>

### BUG-10 — Any `/me` error logs the member out

- **Status:** Confirmed.
- **Location:** `dashboard/layout.js:71-74`.
- **What happens:** network errors and 5xx responses clear the session. Offline or flaky users get logged out.
- **Fix:** clear only on 401 or 404.

<a id="bug-11"></a>

### BUG-11 — Frontend checks a status that doesn't exist

- **Status:** Confirmed, low impact.
- **Location:** `dashboard/layout.js:105`.
- **What happens:** the code checks `status === "rejected"`, but the `MemberStatus` enum has no `rejected` value. This is dead logic.

<a id="bug-12"></a>

### BUG-12 — Email and identifier case is not normalised

- **Status:** Confirmed.
- **Location:** `auth.routes.js:101-103, 245-247`.
- **What happens:** emails are stored and matched exactly as typed. `A@x.com` and `a@x.com` can register twice, and login fails if the casing differs.

<a id="bug-13"></a>

### BUG-13 — `POST /api/users` cannot succeed and is unused

- **Status:** Confirmed.
- **Location:** `users.routes.js:284-295`.
- **What happens:** `mapUserWrite` strips `passwordHash`, a required column, so create always fails. No frontend code calls this endpoint. If it is "fixed" naively, the same body would also allow setting `role` ([SEC-01](#sec-01) pattern).
- **Fix:** remove it, or rebuild it with an explicit allow-list.

<a id="feat-01"></a>

### FEAT-01 — No self-service password reset

- **Status:** Confirmed (not implemented).
- **Evidence:** there is no forgot/reset route in `auth.routes.js` and no reset UI (no "forgot"/"reset" strings in `translations.js`). The only path is an admin running `backend/scripts/reset-password.js` against the production DB, and that script prints the new password to the console (`:38`).
- **Impact:** members who forget their password depend on a technical admin.
- **Fix:** an email or SMS OTP reset flow with short-lived single-use tokens and rate limiting.

---

## 10. Security Audit

Severity is the realistic impact. Confidence is **Confirmed** (code path verified), **Strong indication**, or **Needs verification**.

<a id="sec-01"></a>

### SEC-01 — Admins can escalate their own permissions and change their jurisdiction

| | |
|---|---|
| Category | Broken access control / privilege escalation |
| Location | `backend/src/routes/users.routes.js:201-243`, `src/lib/serialize.js:28-70` |
| Evidence | For `isSelf && isAdmin`, the only fields removed for non-super admins are `role` and `division` (lines 217-226). `permissions`, `state`, `postingDistrictId`, `status`, `validUntil`, and others pass straight into `prisma.user.update`. `requirePermission` reads `permissions` from the DB (`middleware/auth.js:74-79`). Scope is derived from the DB `state` / `postingDistrictId` (`districtScope.js:19-66`). |
| Scenario | A `district_team` user PATCHes their own record with every permission key and a different `state` or district. They gain every permissioned area and can view and act on members in any state. |
| Impact | Breaks the whole district/division/state permission model. Exposes member PII nationwide. |
| Severity · Confidence | **Critical · Confirmed** |
| Fix | Use an explicit **allow-list** of self-editable fields per role. Never accept `permissions`, `role`, `state`, `division`, `postingDistrictId`, `status`, `validUntil`, `membershipId`, payment fields, or timestamps through this endpoint. Add dedicated super-admin endpoints for those. |
| **Status** | **Fixed (uncommitted, not deployed).** `users.routes.js` now uses explicit per-actor allow-lists (`editableUserFields`): a member gets profile fields plus their own posting location; a team admin editing themselves gets profile fields only; a team admin editing others gets `status` only, and only for `role: member` targets in their scope, with the `members` permission read from the DB. Super-admin keeps `role`, `division`, `state`, district, `userType`, and `status`. `permissions` stays on `PATCH /:id/permissions`. Any other field is refused with **403** unless it is the current value echoed back unchanged. The actor's role and permissions are read from the DB, not the token. **Tests:** "SEC-01" suite. **Remaining:** `POST /api/users` (BUG-13) still uses `mapUserWrite`. It is unused and cannot succeed, but should be removed. |

<a id="sec-02"></a>

### SEC-02 — Members can write protected fields on their own record

| | |
|---|---|
| Category | Mass assignment / IDOR on own record |
| Location | `users.routes.js:216-222`, `serialize.js:28-70` |
| Evidence | For members, only `role`, `status`, `userType`, and `division` are stripped. Still writable: `validUntil`, `membershipId`, `postingDistrictId`, `permissions`, `paymentTransactionIdCandidates` (not stripped, unlike the other payment fields), `lastContributionAt`, `joinedAt`, `email`, `phone`, `pan`, `termsAccepted`. |
| Scenario | Setting `validUntil` far in the future means the account never lapses. Clearing `paymentTransactionIdCandidates` frees a previously used UTR for reuse. Changing `membershipId` impersonates another member's ID on Kanyadan and status emails. |
| Impact | Membership-fee evasion, duplicate-payment bypass, identity confusion. |
| Severity · Confidence | **High · Confirmed** |
| Fix | Same allow-list as SEC-01. For members, allow only contact, address, and nominee fields. |
| **Status** | **Fixed (uncommitted, not deployed).** The same allow-list as SEC-01 applies. Members can no longer write `validUntil`, `membershipId`, `status`, `role`, `permissions`, `userType`, `lastContributionAt`, or `paymentTransactionIdCandidates`; these return 403. Profile, nominee, and posting-location edits still work. The renewal page no longer PATCHes `lastContributionAt`. **Tests:** "SEC-02" suite. **Business decision:** members can still change their own posting district, which moves them between district teams' scopes. |

<a id="sec-03"></a>

### SEC-03 — Self-activation through a "vyawastha" payment

| | |
|---|---|
| Category | Business-logic bypass / payment integrity |
| Location | `backend/src/routes/payments.routes.js:46-101` |
| Evidence | Any authenticated user can POST `purpose: "vyawastha"` with any `screenshotUrl` string, any unused `transactionId`, and any `amount`. The server then sets `status: "active"` and a new `validUntil` (lines 96-101). The "only previously-active members" restriction exists only in the frontend gate (`dashboard/layout.js:102-104`). Nothing compares `amount` to `PaymentConfig.vyawasthaFees`. |
| Scenario | A user registers with a fake screenshot. Instead of waiting for approval, they call this endpoint once and become an active member. |
| Impact | Admin approval is bypassed, and active-member status (benefit eligibility) can be gained without payment. |
| Severity · Confidence | **Critical · Confirmed** |
| Fix | Do not change `status` on submission. Record the payment as `pending_review`. Activate only on admin approval, or on a bank-SMS match with amount ≥ the configured fee. Server-side, require `status` was `active` or lapsed. |
| **Status** | **Fixed (uncommitted, not deployed) as a pending-review workflow.** `POST /api/payments` with `purpose: vyawastha` never changes the member's status or validity. It accepts only renewal-eligible accounts (`isRenewalEligible`: active, or pending with a past `validUntil`), so a new signup or a suspended member gets 403. The amount must be at least the configured `PaymentConfig.vyawasthaFees[userType]`, otherwise 400. A second submission while one is awaiting verification gets 409. Activation happens only through (a) the existing shared-secret bank-SMS webhook, which re-checks eligibility and fee and updates the payment and user in one `$transaction`, or (b) an admin with the `members` permission approving the member, which now also starts the next cover cycle. The client `ocrVerified` flag is stored only as a hint; the member's renewal list now shows "Verified" only for bank-confirmed payments. **Tests:** "SEC-03" suite. **Remaining:** admin-approved renewals still display "pending" on the member's list, because no per-payment approval field exists. The bank path depends on `BANK_SMS_WEBHOOK_SECRET` being set in production (unverified) and on BUG-05. The November cycle date (BUG-02) is unchanged. |

<a id="sec-04"></a>

### SEC-04 — Kanyadan applications readable without logging in

| | |
|---|---|
| Category | Broken access control / sensitive data exposure |
| Location | `backend/src/routes/kanyadan.routes.js:11-21` |
| Evidence | The membership filter applies only `if (req.user && !ADMIN…)`. With no token, `where` is empty, and up to 200 applications are returned (applicant name, membership ID, daughter's name, district, marriage date, amount, remarks). A logged-in member can pass any `membershipId` (IDOR). |
| Impact | Public exposure of personal and family data. |
| Severity · Confidence | **High · Confirmed (code)**. Not exercised against production by design. |
| Fix | Require auth. For members, filter by the DB-derived `membershipId` of `req.user`, never by the query string. |
| **Status** | **Fixed (uncommitted, not deployed).** `GET /api/kanyadan` requires login. Members (or anyone sending `?mine=1`) see only entries matching the `membershipId` read from their own DB record; the query string is ignored. The full list needs `super_admin` or the `kanyadan` permission, plus district scope. `POST` accepts only `daughterName`, `district`, and `marriageDate`. `applicantName` and `membershipId` are taken from the account, and status, amount, remarks, or another member's ID return 403. The public `/kanyadan` form no longer asks for name and membership ID. **Tests:** "SEC-04" suite. **Remaining:** the admin `PATCH /:id` still accepts any field from in-scope admins, for example moving an application to another district. |

<a id="sec-05"></a>

### SEC-05 — Kanyadan creation accepts any field

| | |
|---|---|
| Category | Mass assignment |
| Location | `kanyadan.routes.js:23-33` (PATCH `48-56` has the same pattern for admins) |
| Evidence | `prisma.kanyadan.create({ data: req.body })`. The applicant can set `status: "approved" / "disbursed"`, `amountSanctioned`, `remarks`, and any `membershipId` (the public `/kanyadan` form takes a free-text ID). |
| Severity · Confidence | **High · Confirmed** |
| Fix | Allow-list `daughterName`, `district`, `marriageDate`. Derive the applicant from `req.user`. Force `status: "applied"`. |

<a id="sec-06"></a>

### SEC-06 — Payment verification flags and amounts trusted from the client

| | |
|---|---|
| Category | Client-side trust / payment integrity |
| Location | `auth.routes.js:161-162`, `payments.routes.js:78-79, 170-171`, `register/page.js:191-194` |
| Evidence | `paymentOcrVerified` / `ocrVerified` and `paymentAmount` / `amount` are stored exactly as sent. The "amount below fee" rule is checked only in the browser. `screenshotUrl` can be any string; it is not checked to be an object in the project's own bucket. |
| Impact | Admins and the email alert logic (`flagOcrMismatch`) rely on a value an attacker controls. An underpayment can be recorded as verified. |
| Severity · Confidence | **High · Confirmed** |
| Fix | Treat OCR as a hint only. Enforce `amount ≥ fee` server-side. Validate `screenshotUrl` against the bucket prefix. Show "OCR verified" in admin views as unverifiable. |

<a id="sec-07"></a>

### SEC-07 — Token role is never rechecked; tokens can't be revoked

| | |
|---|---|
| Category | Session management |
| Location | `middleware/auth.js:39-58`, `auth.routes.js:30-32` |
| Evidence | `requireRole` trusts `role` inside a 30-day JWT. A demoted or deleted admin keeps access to role-gated routes until the token expires. Password change does not invalidate existing tokens. Tokens are stored in `localStorage` (`api.js:21-23`). |
| Severity · Confidence | **Medium · Confirmed** |
| Fix | Load the user (role and status) per request, or keep a `tokenVersion` on User. Shorten the lifetime. |

<a id="sec-08"></a>

### SEC-08 — CORS accepts any `*.vercel.app` origin with credentials

| | |
|---|---|
| Category | CORS misconfiguration |
| Location | `backend/server.js:43-49, 56-65` |
| Evidence | Live preflight from `https://evil-example.vercel.app` returned `Access-Control-Allow-Origin` echoing that origin with `Allow-Credentials: true`. Auth uses Bearer tokens rather than cookies, which limits the impact. |
| Severity · Confidence | **Medium · Confirmed (live)** |
| Fix | Allow only the production domain and the project's own preview pattern. |

<a id="sec-09"></a>

### SEC-09 — Rate limiting is narrow and likely shared across all users

| | |
|---|---|
| Category | Brute force / denial of service |
| Location | `server.js:68-69`, `upload.routes.js:8` |
| Evidence | There is no `app.set("trust proxy", …)`, while the API sits behind Nginx (live `Server: nginx` header). `req.ip` is therefore the proxy's address, so the 50-per-15-minute auth limit and the 20-upload limit are likely **one bucket for everyone**. A single client can lock out all logins, and legitimate registration days can hit the upload cap. Contact, newsletter, guest donation, `txn-available`, and `bank-sms/verify` have no limit at all. |
| Severity · Confidence | **Medium · Strong indication** (proxy confirmed; server logs not available) |
| Fix | `app.set("trust proxy", 1)`. Add per-route limiters. Add per-account login throttling. |

<a id="sec-10"></a>

### SEC-10 — Account, transaction, and UTR existence can be probed

| | |
|---|---|
| Category | Enumeration |
| Location | `auth.routes.js:249-252` (404 vs 401), `auth.routes.js:302-307`, `bankSms.routes.js:116-135` |
| Evidence | Login reveals whether an email or phone exists. The public endpoints reveal whether a transaction ID was used (and when), and the credited amount for any UTR. |
| Severity · Confidence | **Low · Confirmed** |

<a id="sec-11"></a>

### SEC-11 — Public endpoints can be used to send email

| | |
|---|---|
| Category | Abuse / email relay |
| Location | `payments.routes.js:134-195`, `contact.routes.js:11-39` |
| Evidence | Unauthenticated, unthrottled requests trigger receipt emails from the organisation's Gmail account to **any address**, with attacker-chosen name text (HTML-escaped), plus admin alert emails. |
| Severity · Confidence | **Medium · Confirmed** |
| Fix | Rate limit, add a CAPTCHA, delay the guest receipt until verified, and cap field lengths. |

<a id="sec-12"></a>

### SEC-12 — Unverified, client-supplied amounts inflate public campaign totals

| | |
|---|---|
| Category | Data integrity |
| Location | `campaigns.routes.js:15-40` |
| Evidence | The `raisedAmount` shown on the public page sums every payment, verified or not. |
| Severity · Confidence | **Medium · Confirmed** |
| Fix | Count only verified or approved payments, or show "pending verification" separately. |

<a id="sec-13"></a>

### SEC-13 — Any admin can read any member's payment history

| | |
|---|---|
| Category | Broken access control |
| Location | `payments.routes.js:209-215` |
| Evidence | Role check only. There is no district scope and no permission check. |
| Severity · Confidence | **Medium · Confirmed** |

<a id="sec-14"></a>

### SEC-14 — Member read, approve, and edit don't check the `members` permission

| | |
|---|---|
| Category | Broken access control |
| Location | `users.routes.js:73-254` |
| Evidence | `requireRole(ADMIN_ROLES)` plus scope, with no `requirePermission("members"/"users-list")`. A team admin with no permissions can still approve, suspend, and edit members in scope through the API. |
| Severity · Confidence | **Medium · Confirmed** |

<a id="sec-15"></a>

### SEC-15 — Default admin credential in the repository

| | |
|---|---|
| Category | Hardcoded credential |
| Location | `backend/scripts/seed.js:42-45, 73`; also documented in `README.md` and `backend/README.md` |
| Evidence | The seed creates a `super_admin` with a fixed, published password. Whether it was changed in production is unknown. The repository's visibility could not be checked (`gh` could not resolve it). |
| Severity · Confidence | **High if unchanged · Needs verification** |
| Fix | Confirm the password was rotated. Make the seed read the password from an env var or prompt. Remove it from the READMEs. |

<a id="sec-16"></a>

### SEC-16 — Frontend sends no browser security headers

| | |
|---|---|
| Category | Security headers |
| Location | Live headers on the Vercel site; `next.config.js` / `vercel.json` |
| Evidence | Only HSTS is present. There is no CSP, `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options`, or `Referrer-Policy`, so the site can be framed (clickjacking on admin pages). The API does send helmet headers. |
| Severity · Confidence | **Medium · Confirmed (live)** |

<a id="sec-17"></a>

### SEC-17 — JWT in `localStorage`

| | |
|---|---|
| Category | Token storage |
| Location | `api.js:7-29` |
| Evidence | Any XSS would expose the token. **No `dangerouslySetInnerHTML` or `innerHTML` sinks were found** in the frontend, which lowers the practical risk. |
| Severity · Confidence | **Low · Confirmed** |

<a id="sec-18"></a>

### SEC-18 — File upload validation and public storage

| | |
|---|---|
| Category | File upload |
| Location | `storage.js:16-21`, `upload.routes.js` |
| Evidence | Any `image/*` MIME is accepted, including SVG (stored as `.bin` with `image/svg+xml`). There is no magic-byte check. The screenshot upload is unauthenticated (storage abuse). The bucket is public, so payment screenshots (names, phone numbers, UPI IDs) are readable by anyone with the URL. URLs are random, not guessable. |
| Severity · Confidence | **Medium · Confirmed** |
| Fix | Allow only jpeg, png, and webp, checked by magic bytes. Use a private bucket with signed URLs for payment proofs. |

<a id="sec-19"></a>

### SEC-19 — Known-vulnerable dependencies

| | |
|---|---|
| Category | Dependency risk |
| Location | `npm audit --omit=dev` results |
| Evidence | **Frontend: 4** — critical: `next` (14.2.35 range), `dompurify` (via `jspdf`); high: `postcss`, `source-map-js`. **Backend: 10** — 1 critical (`proxy-addr`, only exploitable with trust-proxy subnets), 3 high (`body-parser`, `path-to-regexp`, …), 2 moderate (`morgan`, `qs`), 4 low. |
| Severity · Confidence | **Medium · Confirmed (advisories)**. Exploitability per advisory was not assessed. |
| Fix | Upgrade Express (4.21.x latest / 5), `@supabase/supabase-js`, `jspdf`. Plan a Next upgrade (audit suggests a major version). Test after each. |

<a id="sec-20"></a>

### SEC-20 — Bank-SMS webhook secret comparison and configuration

| | |
|---|---|
| Category | Webhook authentication |
| Location | `bankSms.routes.js:19-24` |
| Evidence | The secret is compared with `!==` (not constant-time). `BANK_SMS_WEBHOOK_SECRET` is not in the local `.env`, so the webhook fails closed locally. The production setting is unknown. |
| Severity · Confidence | **Low · Confirmed / Needs verification** |

<a id="sec-21"></a>

### SEC-21 — Public directory confirms phone-to-name

| | |
|---|---|
| Category | Privacy |
| Location | `users.routes.js:48-51` |
| Evidence | An exact 10-digit search confirms whether a phone number belongs to an active member and returns the name and district. |
| Severity · Confidence | **Low · Confirmed** |

<a id="sec-22"></a>

### SEC-22 — Officials' contact details are public

| | |
|---|---|
| Category | Privacy |
| Location | `officials.routes.js:38-68` |
| Evidence | Phone, WhatsApp, and email are public. This appears intended; it needs the officials' consent. |
| Severity · Confidence | **Low · Needs verification** |

<a id="sec-23"></a>

### SEC-23 — Server version disclosure

| | |
|---|---|
| Category | Information disclosure |
| Location | Live `Server: nginx/1.24.0 (Ubuntu)` |
| Severity · Confidence | **Low · Confirmed** |

<a id="sec-24"></a>

### SEC-24 — Admin-entered links not scheme-checked

| | |
|---|---|
| Category | Stored XSS (admin-only input) |
| Location | `homeContent.routes.js`, rendered at `app/page.js:341, 364` |
| Evidence | Cause hrefs are not checked for the `javascript:` scheme. Only super_admin can set them. |
| Severity · Confidence | **Low · Confirmed** |

**Positive controls observed:** bcrypt hashing; `passwordHash` stripped from responses; helmet on the API; email HTML escaped (`mailer.js:28-40`); upload paths sanitised with random names and `upsert:false`; district scoping applied consistently on list routes; the webhook fails closed; no SQL injection surface (Prisma parameterised queries only, no raw SQL found); no secrets in the frontend bundle (only `NEXT_PUBLIC_API_URL` and the site name and registration number); `.env` files are git-ignored and were never committed (`git log` on `.env` paths is empty).

---

## 11. Unnecessary Features and Overengineering

<a id="oe-01"></a>

### OE-01 — Unused components

- **What it is:** `CategorySelect`, `DiamondDivider`, `HeroCarousel` (plus `MandalaOrnament`, used only by it), `LogoutButton`, `NewsletterBar`, `PendingUserRow`, `SahyogHighlights`, and `lib/useAdminGuard.js`.
- **Evidence of no use:** no import anywhere in `src/` (grep of names and import paths).
- **Recommendation:** remove. Side effect: none expected. Effort: Small.

<a id="oe-02"></a>

### OE-02 — Unused dependency `lucide-react`

- **What it is:** listed in `package.json:15`.
- **Evidence of no use:** no import, dynamic import, or config reference.
- **Recommendation:** remove. Effort: Small.

<a id="oe-03"></a>

### OE-03 — MongoDB compatibility layer

- **What it is:** `withMongoIds` (`serialize.js:7-16`) duplicates every `id` as `_id` on every response object, because the frontend still uses Mongo-style `_id`.
- **Why it may be unnecessary:** it adds payload weight and confusion.
- **Recommendation:** SIMPLIFY later by migrating the frontend to `id`. Risk: touches many files. Effort: Medium.

<a id="oe-04"></a>

### OE-04 — Registration payment stored twice

- **What it is:** registration payment data lives both in `User.payment*` and in a `Payment(purpose=registration)` row (`schema.prisma:180-196, 487-528`).
- **Why it may be unnecessary:** two sources of truth. Bank verification sets only the `User` flag for registrations, so the two can drift.
- **Recommendation:** MERGE onto `Payment`. Effort: Large (data migration).

<a id="oe-05"></a>

### OE-05 — `ADMIN_ROLES` defined in many places

- **What it is:** the same role list is defined in 6+ backend files and 3+ frontend files.
- **Recommendation:** centralise. Effort: Small.

<a id="oe-06"></a>

### OE-06 — Probably unused translation keys

- **What it is:** about 105 of 724 keys have no literal or prefix reference (heuristic), for example `home.testimonials.*`.
- **Recommendation:** INVESTIGATE, then prune. Effort: Small.

<a id="oe-07"></a>

### OE-07 — Leftovers from the old stack

- **What it is:** a `res.cloudinary.com` image pattern (`next.config.js:9`), a gitignored `backend/uploads/gallery/*` local folder, the "NSCT/MongoDB" READMEs, and a stale `NEXT_DIST_DIR` comment in `next.config.js:3-4` (`package.json` never sets it).
- **Recommendation:** remove or update. Effort: Small.

<a id="oe-08"></a>

### OE-08 — Fee values hardcoded beside the editable config

- **What it is:** `admin/payments/page.js:9-12` (₹2099/1599/1299/899 in labels) and `translations.js:95, 126` (₹51) hardcode fee amounts, while `PaymentConfig` is editable.
- **Why it matters:** they will drift after the first fee change.
- **Recommendation:** read values from config. Effort: Small.

<a id="oe-09"></a>

### OE-09 — Four font families

- **What it is:** four font families for two scripts (`layout.js:9-25`).
- **Recommendation:** SIMPLIFY to two. Effort: Small.

<a id="oe-10"></a>

### OE-10 — Browser OCR

- **What it is:** each payer downloads the Tesseract WASM and an approximately 5 MB English language file.
- **Why keep it:** it gives payers useful feedback.
- **Caveat:** it is not a security control ([SEC-06](#sec-06)).
- **Recommendation:** KEEP as UX, lazy-loaded (already dynamic `import()`).

<a id="oe-11"></a>

### OE-11 — Two Kanyadan application forms

- **What it is:** the public `/kanyadan` form (free-text membership ID, needs login anyway) and `/dashboard/kanyadan` (identity from session).
- **Recommendation:** MERGE. Keep the public page informational and link it to the dashboard form. Effort: Small.

<a id="oe-12"></a>

### OE-12 — Expiry sweep on every admin request

- **What it is:** `syncExpiredMemberships` runs a table-wide `updateMany` on every admin list and overview call (`users.routes.js:74, 146, 162`, `stats.routes.js:28`).
- **Recommendation:** SIMPLIFY to a daily cron job, or compute "lapsed" at read time. Effort: Small.

Essential services (registration, renewals, Sahyog, Kanyadan, campaigns, officials, scoping) are **not** recommended for removal.

---

## 12. Backend, API and Database Findings

- **Endpoints:** listed in §5.2 (about 85 handlers across 21 routers).
- **Validation:** ad hoc. Many write routes pass `req.body` almost unchanged to Prisma: Sahyog create and update, Kanyadan, users PATCH. There is no schema validation library ([BUG-08](#bug-08)).
- **Errors:** most handlers catch errors and return 500 with a generic message. Some routes have no try/catch, for example `users.routes.js:37-70` and the Sahyog POST. On Express 4, a rejected promise there is **not** routed to the error handler; the request hangs or produces an unhandled rejection. **Strong indication.**
- **Models:** 17 models (§3). `District` is unique on `[name, state]`. `User.email`, `phone`, `pan`, and `membershipId` are unique. **`Payment.transactionId` is not unique** ([BUG-06](#bug-06)). `Kanyadan` and `Sahyog` link to members by **free-text `membershipId` and district name**, not foreign keys, so renames and ID changes break the links silently ([SEC-02](#sec-02) makes this worse).
- **Indexes:** reasonable on the main filters. There is no index on `User.status` / `validUntil`, which the sweep in [OE-12](#oe-12) scans.
- **Pagination:** present on users, contact, and newsletter. **Missing** on Sahyog and Kanyadan (`take: 200`, silent truncation) and on campaigns admin (loads every payment).
- **Schema management:** `prisma db push` with no migration history ([DEP-02](#dep-02)).
- **Backups and recovery:** **not documented** in the repository. Supabase-managed backups may exist ([DEP-05](#dep-05)).
- **Scripts:** one-off maintenance scripts (`backend/scripts/*`) write directly to the production DB, with no dry-run flag. `reset-password.js:38` prints the new password to the console.

---

## 13. Performance Audit

**Measured:** the local `next build` succeeded. First-load JS: shared 87.7 kB; `/` 200 kB; admin pages 178–222 kB; `/dashboard/vyawastha/add` 223 kB. No Core Web Vitals or production timings were measured.

<a id="perf-01"></a>

### PERF-01 — Every page is client-rendered

All content pages render client-side and fetch after hydration. Public pages show loaders first, which hurts first paint and SEO ([SEO-01](#seo-01)).

<a id="perf-02"></a>

### PERF-02 — India map geometry in the home bundle

`components/IndiaMap.js` is about 180 KB of SVG path data that ships in the home bundle. It could be lazy-loaded or moved to a static SVG asset.

<a id="perf-03"></a>

### PERF-03 — In-memory scans in bank-SMS handling

`bank-sms/verify` loads up to 5,000 rows and filters in JS (`bankSms.routes.js:122-128`). The webhook loads **every** unverified user and payment on each SMS (`:54-63`). Both should be indexed queries on a normalised UTR column.

<a id="perf-04"></a>

### PERF-04 — Campaign totals load every payment

`campaigns` GET loads every payment row to sum amounts (`campaigns.routes.js:21-40`). A `groupBy` / `aggregate` would do this in the database.

<a id="perf-05"></a>

### PERF-05 — Sequential stats counts

`stats` GET runs 4 sequential counts (`stats.routes.js:14-16`). One `groupBy` replaces them.

<a id="perf-06"></a>

### PERF-06 — Unoptimised images

There are 38 `<img>` tags and no `next/image`. The header logo `public/img/logo-aewa.jpg` is **326 KB**, rendered at about 64 px.

<a id="perf-07"></a>

### PERF-07 — Silent list truncation

Sahyog and Kanyadan lists are capped at 200 rows with no pagination. Records beyond 200 are silently missing. This is a functional issue as well as a performance one.

**Other observations:**

- Global `morgan("dev")` logging in production (`server.js:54`).
- No caching headers on public GETs (home-content, officials, designations).
- The service worker caches static assets cache-first and versions caches (`sw.js:6`), which is fine.
- No event-listener leaks were spotted in the reviewed components. This was not exhaustively verified.

---

## 14. UI/UX and Accessibility Audit

- **Strengths:** a consistent design system (Tailwind tokens, shared `.input` / `.btn-*` classes), bilingual toggle, mobile bottom nav, PWA install, and clear payment status messages in both languages.
- **UX-01 · Payment form complexity:** OCR, lock/unlock, duplicate checks, and bank verify all sit inside one long registration form. This is heavy for ordinary members. Consider a step-wise flow (details → payment → review).
- **UX-02 · Home page length:** the home page has 10+ sections (hero, campaigns, about, causes, awareness, gallery, updates, map, user-type selector). Consider trimming or merging.
- **UX-03 · Unverified "100%" claim:** a hardcoded "100%" transparency stat (`app/page.js:236`) is a claim, not data.
- **A11Y-01 · Page language:** `<html lang="hi">` is static in SSR (`layout.js:65`). It switches client-side (`LanguageContext.js:25`), so English mode is announced as Hindi until hydration.
- **A11Y-02 · Focus visibility:** `.input` removes the outline but adds a focus ring, which is acceptable. Custom buttons and links were not all checked for focus styles. **Needs a manual keyboard pass.**
- **A11Y-03 · Image alt text:** checked occurrences carry `alt`, with decorative images using `alt=""`. Not every one of the 38 was verified.
- **A11Y-04 · Missing error pages:** there is no custom 404 or error page. Error boundaries are absent ([SEO-04](#seo-04)).
- **A11Y-05 · Colour contrast:** not measured. Saffron or green text on light backgrounds should be checked with a contrast tool.

---

## 15. SEO and Deployment Audit

<a id="seo-01"></a>

### SEO-01 — One title for every page

A single global `title` and `description` are used (`app/layout.js:27-39`). No page exports its own metadata. Every route shares one title, and the content is client-rendered.

<a id="seo-02"></a>

### SEO-02 — No robots.txt or sitemap

`robots.txt` and `sitemap.xml` return **404** (verified live).

<a id="seo-03"></a>

### SEO-03 — No sharing or canonical metadata

There is no `metadataBase`, canonical URL, Open Graph image, or Twitter card. No structured data (an `Organization` schema would fit).

<a id="seo-04"></a>

### SEO-04 — Default error pages only

There is no `not-found.js` or `error.js`. Next's default pages are served.

<a id="dep-01"></a>

### DEP-01 — No tests, lint, or CI

No tests, no ESLint config (`next lint` would prompt to create one), and no CI workflow.

<a id="dep-02"></a>

### DEP-02 — No migration history

The schema is applied with `prisma db push`. There is no migration history and no record of production schema changes.

<a id="dep-03"></a>

### DEP-03 — Logging and monitoring

Logging is `console` plus `morgan("dev")`. There is no error monitoring or uptime alerting beyond `/health`.

<a id="dep-04"></a>

### DEP-04 — Stale docs and config comments

The READMEs describe the wrong stack, and a comment in `next.config.js` is wrong (see [OE-07](#oe-07)).

<a id="dep-05"></a>

### DEP-05 — Backups not documented

There is no backup or restore documentation.

**Deployment notes:**

- The API base URL comes from `NEXT_PUBLIC_API_URL`, normalised in `api.js:4-6`.
- CORS: see [SEC-08](#sec-08).
- Both `package-lock.json` files are present and consistent with installed `node_modules` (both builds and audits ran).

**Content consistency:**

- Benefit claims ("₹50 lakh to ₹1 crore" death assistance, `translations.js:89, 537`; ₹5 lakh accident insurance and ₹1 lakh mediclaim, `niyamawali.r9-r10`) are stated in several places. They were **not** checked against official rules, which were not available. They may legitimately cover different contexts.
- The ₹51 annual fee copy can drift from the config ([OE-08](#oe-08)).
- The renewal rule copy contradicts the code ([BUG-02](#bug-02)).
- The network map heading's state count is now computed from the DB (changed in this session, commit `48635b3`). Delhi (a UT) is counted as a "state".

---

## 16. Data Quality and Privacy Review

- **PII collected:** name, father/husband name, PAN, DOB, gender, blood group, phone, email, address, pincode, nominee name and mobile, employer, posting location, and payment screenshots.
- **DATA-01 · No privacy policy:** there is no privacy policy or data-retention statement anywhere in the frontend (grep for "privacy" / "गोपनीयता": no matches). Terms acceptance is stored, but its text and versioning were not found.
- **DATA-02 · Payment screenshots in a public bucket:** see [SEC-18](#sec-18).
- **DATA-03 · Links by free text:** Kanyadan and Sahyog link to members by free-text ID and name, so data-quality issues (typos, renamed districts) silently break joins (§12).
- **DATA-04 · Hardcoded fee labels:** see [OE-08](#oe-08). Designations were moved to a DB table, which is good.
- **DATA-05 · Logging:** `console.error(err)` may log full Prisma errors that include field values. `reset-password.js` prints the new password. Registration alert emails include member phone and email; this is admin-bound and acceptable.
- **API exposure:** the public directory returns only name, membership ID, category, joined date, and district or block, which is appropriate. `GET /api/users/:id` returns the full record (minus password hash) to self or an in-scope admin. The Kanyadan list is public ([SEC-04](#sec-04)).
- **Records not inspected:** no production rows were read, so duplicates and inconsistent names could not be measured.

---

## 17. Testing Results and Verification Gaps

| Test | Expected | Actual | Result | Evidence / follow-up |
|---|---|---|---|---|
| Frontend production build (`next build`, separate dist dir, removed afterwards) | Compiles | Compiled; 43 routes generated | **Pass** | Route-size table in §13 |
| Backend regression tests (`npm test` in `backend/`, Node built-in runner) | SEC-01 to SEC-04 blocked | 34 / 34 pass | **Pass** | Same tests on the original code: 27 / 34 fail |
| Frontend build after the P0 fixes | Compiles | Compiled | **Pass** | `/kanyadan`, `/dashboard/kanyadan`, `/dashboard/vyawastha*` built |
| Lint (`next lint`) | Runs | No ESLint config; would prompt interactively | **Blocked** | Add a config ([DEP-01](#dep-01)) |
| Unit / integration tests | Exist | None in repository | **Not Run** | — |
| `npm audit` (frontend, backend) | No high or critical | 4 and 10 issues | **Fail** | [SEC-19](#sec-19) |
| Live security headers | CSP, XFO, nosniff | Only HSTS on frontend | **Fail** | [SEC-16](#sec-16) |
| Live CORS with a foreign `*.vercel.app` origin | Rejected | Allowed with credentials | **Fail** | [SEC-08](#sec-08) |
| robots.txt / sitemap.xml | 200 | 404 / 404 | **Fail** | [SEO-02](#seo-02) |
| OCR amount and ID extraction on synthetic receipts | ₹2,099 and IDs found | Found (light, dark, and mangled ₹ cases) | **Pass** | Earlier in this session (synthetic images only) |

**Manual and automated tests still needed** (none executed against production):

1. Member PATCH of `validUntil`, `permissions`, and `membershipId` is rejected (SEC-01, SEC-02).
2. A pending user cannot become active via `POST /payments {vyawastha}` (SEC-03).
3. Anonymous `GET /api/kanyadan` returns 401 (SEC-04).
4. Register after deleting a member succeeds and gets a unique ID (BUG-01).
5. Renewal on 15 Nov sets `validUntil` to the next year's 30 Nov (BUG-02).
6. A team admin with the `gallery` permission can use the Gallery page (BUG-03).
7. Login rate limit applies per client IP behind Nginx (SEC-09).
8. Bank SMS with a UTR matches a payment whose UTR is only a candidate (BUG-05).
9. A keyboard-only walkthrough of register, login, and dashboard (A11Y-02).
10. Mobile layout of tables in the admin panel.

---

## 18. Master Prioritized Findings

| ID | Finding | Category | Priority | Severity | Evidence | Recommended Action |
|---|---|---|---|---|---|---|
| [SEC-01](#sec-01) | Admin self-PATCH grants permissions and changes jurisdiction | Access control | **P0** | Critical | `users.routes.js:201-243` | Per-role field allow-list — **Fixed (uncommitted)** |
| [SEC-03](#sec-03) | Vyawastha payment self-activates any account | Business logic | **P0** | Critical | `payments.routes.js:96-101` | Activate only on review or bank match — **Fixed (uncommitted)** |
| [SEC-02](#sec-02) | Member self-PATCH mass assignment | Access control | **P0** | High | `users.routes.js:216-222` | Allow-list — **Fixed (uncommitted)** |
| [SEC-04](#sec-04) | Anonymous read of all Kanyadan applications | Data exposure | **P0** | High | `kanyadan.routes.js:11-21` | Require auth; derive ID server-side — **Fixed (uncommitted)** |
| [SEC-05](#sec-05) | Kanyadan create accepts status and amount | Mass assignment | P1 | High | `kanyadan.routes.js:23-33` | Allow-list; force `applied` — **Fixed (P0 round)** |
| [SEC-06](#sec-06) | Client-trusted OCR flag and amount | Payment integrity | P1 | High | `auth.routes.js:161-162` | Server-side fee check — **Fixed (round 3)** |
| [SEC-15](#sec-15) | Default admin credential in repo | Secrets | P1 | High (if unchanged) | `scripts/seed.js:42-45` | Verify rotation; env-driven seed |
| [SEC-09](#sec-09) | Rate limits shared behind proxy; many endpoints unlimited | DoS / brute force | P1 | Medium | `server.js:68` | `trust proxy` + per-route limits — **Fixed in code — verify Nginx** |
| [BUG-01](#bug-01) | Membership ID from count → collisions | Data integrity | P1 | High | `auth.routes.js:120-130` | Sequence or transaction — **Fixed (uncommitted)** |
| [BUG-02](#bug-02) | November renewal expires same month | Business logic | P1 | High | `membership.js:6-10` | Fix cycle rule (confirm with org) — **Blocked on decision** |
| [BUG-04](#bug-04) | Member delete erases payments | Data loss | P1 | High | `users.routes.js:257-263` | Soft delete — **Fixed — interim (refuse delete)** |
| [SEC-19](#sec-19) | Critical and high dependency advisories | Dependencies | P1 | Medium | `npm audit` | Upgrade, test — **Backend fixed; Next major upgrade pending** |
| [SEC-07](#sec-07) | JWT role not rechecked; 30-day tokens | Session | P2 | Medium | `auth.js:51-58` | Reload user / token version — **Fixed (round 3)** |
| [SEC-08](#sec-08) | CORS allows any `*.vercel.app` | CORS | P2 | Medium | live + `server.js:43` | Restrict origins — **Fixed (uncommitted)** |
| [SEC-11](#sec-11) | Public email relay via guest donation and contact | Abuse | P2 | Medium | `payments.routes.js:134` | Limits, CAPTCHA — **Fixed (round 3)** |
| [SEC-12](#sec-12) | Unverified amounts in public totals | Integrity | P2 | Medium | `campaigns.routes.js:15-40` | Count verified only — **Blocked on decision** |
| [SEC-13](#sec-13) | Payment history readable by any admin | Access control | P2 | Medium | `payments.routes.js:209` | Scope + permission — **Fixed (uncommitted)** |
| [SEC-14](#sec-14) | Member admin routes skip permission check | Access control | P2 | Medium | `users.routes.js:73-254` | `requirePermission` — **Fixed (uncommitted)** |
| [SEC-16](#sec-16) | No CSP / XFO / nosniff on frontend | Headers | P2 | Medium | live headers | Add `headers()` in Next config — **Fixed (round 3)** |
| [SEC-18](#sec-18) | Weak upload validation; public payment proofs | Upload / privacy | P2 | Medium | `storage.js:16-21` | Magic bytes; private bucket — **Plan written (docs/aewa-sec18-private-screenshots-plan.md)** |
| [BUG-03](#bug-03) | Permission UI vs API mismatch | Functional | P2 | Medium | `admin/layout.js:31-38` | Align — **Fixed (uncommitted)** |
| [BUG-05](#bug-05) | Bank match ignores candidates | Functional | P2 | Medium | `bankSms.routes.js:54-84` | Match candidates — **Fixed (uncommitted)** |
| [BUG-08](#bug-08) | Registration validation gaps → 500 | Validation | P2 | Medium | `auth.routes.js:60-99` | Schema validation |
| [BUG-12](#bug-12) | Email case not normalised | Data quality | P2 | Low | `auth.routes.js:245` | Lowercase on write and read |
| [FEAT-01](#feat-01) | No self-service password reset | Functional | P2 | Medium | no route | OTP / email reset |
| [DATA-01](#16-data-quality-and-privacy-review) | No privacy policy for sensitive PII | Privacy | P2 | Medium | repo-wide grep | Publish policy |
| [PERF-01](#perf-01) | All pages client-rendered | Perf / SEO | P2 | Medium | build output | Server components for public pages |
| [PERF-03](#perf-03) | In-memory scans in bank-SMS routes | Performance | P2 | Medium | `bankSms.routes.js:122` | Indexed query |
| [PERF-07](#perf-07) | Lists truncated at 200 without pagination | Functional | P2 | Medium | `sahyog.routes.js:21` | Paginate |
| [SEO-01](#seo-01) | Single global title | SEO | P2 | Low | `layout.js:27` | Per-page metadata |
| [SEO-02](#seo-02) | No robots or sitemap | SEO | P2 | Low | live 404 | `app/robots.js`, `sitemap.js` |
| [DEP-01](#dep-01) | No tests, lint, CI | Reliability | P2 | Medium | repo | Add minimal API tests + CI — **Partially fixed (tests added)** |
| [DEP-02](#dep-02) | No migration history | Reliability | P2 | Medium | `package.json` | Adopt `prisma migrate` |
| [DEP-05](#dep-05) | Backups not documented | Reliability | P2 | Medium | repo | Document and test restore |
| [SEC-10](#sec-10) | Account, txn, UTR enumeration | Enumeration | P3 | Low | `auth.routes.js:249` | Generic errors |
| [SEC-17](#sec-17) | JWT in localStorage | Session | P3 | Low | `api.js:21` | Consider httpOnly cookie |
| [SEC-20](#sec-20) | Webhook secret check not constant-time; config unknown | Webhook | P3 | Low | `bankSms.routes.js:22` | `timingSafeEqual`; verify env |
| [SEC-21](#sec-21) | Phone-to-name lookup in directory | Privacy | P3 | Low | `users.routes.js:48-51` | Drop phone search |
| [SEC-23](#sec-23) | Nginx version disclosed | Info leak | P3 | Low | live header | `server_tokens off` |
| [SEC-24](#sec-24) | Admin hrefs not scheme-checked | XSS (admin) | P3 | Low | `app/page.js:364` | Validate URLs |
| [BUG-06](#bug-06) | Txn uniqueness race | Integrity | P3 | Low | `txnDuplicate.js` | Unique index |
| [BUG-07](#bug-07) | Renewal is two non-atomic calls | Reliability | P3 | Low | `vyawastha/add/page.js:103` | Server-side |
| [BUG-09](#bug-09) | Sahyog total ignores scope | Functional | P3 | Low | `sahyog.routes.js:22` | Pass `where` |
| [BUG-10](#bug-10) | Any `/me` error logs out | UX | P3 | Low | `dashboard/layout.js:71` | Only on 401 |
| [BUG-11](#bug-11) | `rejected` status not in enum | Dead code | P3 | Low | `dashboard/layout.js:105` | Remove |
| [BUG-13](#bug-13) | `POST /api/users` broken and unused | Dead code | P3 | Low | `users.routes.js:284` | Remove |
| [OE-01](#oe-01) | 8 unused components / hooks | Cleanup | P3 | Low | grep | Remove |
| [OE-02](#oe-02) | Unused `lucide-react` | Cleanup | P3 | Low | grep | Remove |
| [OE-08](#oe-08) | Hardcoded fee labels / ₹51 copy | Content | P3 | Low | `admin/payments/page.js:9` | Use config |
| [PERF-06](#perf-06) | 326 KB logo; no `next/image` | Performance | P3 | Low | `public/img` | Resize / optimise |

Counts: **P0 4 · P1 8 · P2 22 · P3 16** (50 rows).

---

## 19. Keep / Remove / Merge / Improve Matrix

| Feature/Component | Current Purpose | Evidence of Usage | Recommendation | Reason | Risk of Change | Effort |
|---|---|---|---|---|---|---|
| `PATCH /api/users/:id` | Generic profile and admin edit | Used by dashboard edit, renewal, admin members | **IMPROVE** | SEC-01 / SEC-02 | Medium — frontend sends whole form | Medium |
| `POST /api/payments` (vyawastha) | Renewal | Dashboard renewal page | **IMPROVE** | SEC-03, BUG-02 | Medium — changes renewal UX to "pending review" | Medium |
| `GET/POST /api/kanyadan` | Kanyadan scheme | Public + dashboard + admin | **IMPROVE** | SEC-04 / SEC-05 | Low | Small |
| Public `/kanyadan` form | Second application form | Page renders the form | **MERGE** into dashboard | OE-11 | Low | Small |
| Permission system | Team admin areas | Admin sidebar | **IMPROVE** | BUG-03, SEC-14 | Medium | Medium |
| Client OCR (`PaymentProofUpload`) | Fills txn ID and amount | Register, donate, renewal | **KEEP** (UX only) | OE-10 | — | — |
| Bank-SMS verification | Server-side payment proof | Webhook + verify button | **INVESTIGATE** then **IMPROVE** | Needs production secret; BUG-05 | Low | Small |
| `User.payment*` + `Payment` registration row | Dual registration payment record | Many admin views | **MERGE** (later) | OE-04 | High — data migration | Large |
| `withMongoIds` `_id` shim | Mongo-era compatibility | Every response | **SIMPLIFY** (later) | OE-03 | Medium | Medium |
| `syncExpiredMemberships` on reads | Lapse sweep | Admin lists | **SIMPLIFY** | OE-12 | Low | Small |
| `HeroCarousel`, `MandalaOrnament`, `CategorySelect`, `DiamondDivider`, `LogoutButton`, `NewsletterBar`, `PendingUserRow`, `SahyogHighlights`, `useAdminGuard` | Old UI | No imports | **REMOVE** | OE-01 | Very low | Small |
| `lucide-react` | Icons | No imports | **REMOVE** | OE-02 | Very low | Small |
| `POST /api/users` | Admin create member | No caller; cannot succeed | **REMOVE** | BUG-13 | Very low | Small |
| `IndiaMap` | Network map | Home page | **KEEP** / SIMPLIFY delivery | PERF-02 | Low | Small |
| Awareness, Gallery, Officials, Registers, Designations | Content management | Used | **KEEP** | Core organisational content | — | — |
| Hardcoded "100%" stat, ₹ labels | Copy | Rendered | **IMPROVE** | UX-03, OE-08 | Low | Small |
| Stale READMEs | Docs | Misleading | **IMPROVE** | DEP-04 | None | Small |
| Testimonial translation keys | Old copy | Not rendered | **REMOVE** (after review) | OE-06 | Very low | Small |

---

## 20. Code Health Scorecard

Heuristic scores, 1 (poor) to 10 (excellent).

| Category | Score | Justification |
|---|---|---|
| Architecture | **6** | Clean separation between the API and the frontend, plus a sensible Prisma model. Held back by Mongo-shim leftovers, duplicated payment storage, and free-text cross-links (§12, OE-03/04). |
| Code maintainability | **6** | Consistent style and good explanatory comments. Large page files (500+ lines), duplicated constants, no types, no lint (OE-05, DEP-01). |
| Functionality | **7** | A broad, working feature set; the build passes. Defects in ID generation, renewal dates, and permission alignment (BUG-01/02/03). |
| Security | **3** | Multiple confirmed broken-access-control and mass-assignment issues (SEC-01 to SEC-06), even though basic hygiene (bcrypt, helmet, escaping, no SQL injection) is good. |
| Performance | **6** | Reasonable bundle sizes. All pages client-rendered, in-memory scans, unoptimised images (PERF-*). Not measured in production. |
| UI/UX | **7** | Polished, bilingual, mobile-aware. Long home page and a complex payment form (UX-01/02). |
| Accessibility | **NOT VERIFIED** | Only a partial static check; no keyboard, screen-reader, or contrast testing. |
| Data integrity | **3** | Client-trusted payment data, self-editable validity, financial deletes, count-based IDs (SEC-03/06, BUG-01/04). |
| Reliability | **4** | No tests, CI, migrations, monitoring, or documented backups (DEP-*). |
| SEO readiness | **3** | One title, no robots or sitemap, no OG, client-rendered content (SEO-01 to SEO-04). |
| Production readiness | **4** | Deployed and functional, but the P0 items should be fixed before relying on the platform for membership and benefit eligibility. |

---

## 21. Recommended Action Plan

### Fix Immediately

| # | Action | Priority | Reason | Files | Depends on | Effort | Risk | Verify by |
|---|---|---|---|---|---|---|---|---|
| 1 | Replace `mapUserWrite` pass-through with per-role allow-lists; dedicated super-admin endpoints for role, permissions, state, district, status | P0 | SEC-01, SEC-02 | `users.routes.js`, `serialize.js`, `dashboard/edit`, `dashboard/vyawastha/add` | — | M | Medium (frontend sends whole form) | API tests: member and team admin PATCH of protected fields → 400 or ignored |
| 2 | Renewal submission must not activate; activate on admin approval or bank match with amount ≥ fee; server-side "was active" check | P0 | SEC-03, SEC-06 | `payments.routes.js`, admin members UI | 1 | M | Medium (renewal becomes "pending review") | Pending user's vyawastha POST leaves status pending |
| 3 | Kanyadan: require auth, derive applicant from `req.user`, allow-list fields | P0 / P1 | SEC-04, SEC-05 | `kanyadan.routes.js`, `kanyadan/page.js` | — | S | Low | Anonymous GET → 401; status in POST ignored |
| 4 | Confirm the seeded admin password was rotated; remove it from the READMEs and seed | P1 | SEC-15 | `scripts/seed.js`, READMEs | — | S | Low | Login with default fails |
| 5 | Sequence-based membership IDs; 409 on unique violation | P1 | BUG-01 | `auth.routes.js`, schema | — | S–M | Low | Delete + register test |
| 6 | Fix the renewal cycle rule (after confirming the policy) | P1 | BUG-02 | `membership.js` | Org decision | S | Low | Unit test across 1 Nov / 30 Nov / 1 Dec |
| 7 | Soft-delete members; never delete payments | P1 | BUG-04 | `users.routes.js` | — | S | Low | Delete keeps payment rows |
| 8 | `trust proxy` + per-route rate limits | P1 | SEC-09 | `server.js`, routes | — | S | Low | Limit hits per IP only |
| 9 | Dependency upgrades (Express, Supabase, jspdf; plan Next) | P1 | SEC-19 | `package.json` ×2 | Tests (item 13) | M | Medium | `npm audit` clean or justified; smoke test |

### Simplify Next

| # | Action | Reason | Files | Effort | Risk | Verify by |
|---|---|---|---|---|---|---|
| 10 | Align permissions: `requirePermission` on members, payments, gallery and similar, or remove unusable keys | BUG-03, SEC-13, SEC-14 | routes + `admin/layout.js` | M | Medium | Team admin matrix test |
| 11 | Count only verified donations in public totals; throttle guest and contact endpoints | SEC-11, SEC-12 | `campaigns`, `payments`, `contact` routes | S | Low | Totals exclude unverified |
| 12 | Match bank SMS against candidates; indexed UTR column | BUG-05, PERF-03 | `bankSms.routes.js`, schema | S | Low | Webhook test |
| 13 | Add schema validation + minimal API test suite + CI (lint, build, tests) | BUG-08, DEP-01 | backend | M | Low | CI green |
| 14 | Remove unused components, `lucide-react`, `POST /api/users`, the Kanyadan duplicate form | OE-01/02/11, BUG-13 | frontend, backend | S | Very low | Build passes |
| 15 | Paginate Sahyog and Kanyadan; aggregate campaign totals in the DB | PERF-04/07 | routes + admin pages | S–M | Low | 250+ records visible |
| 16 | Restrict CORS; add frontend security headers | SEC-08, SEC-16 | `server.js`, `next.config.js` | S | Low (test CSP carefully) | Header check |
| 17 | Private bucket + signed URLs for payment screenshots; magic-byte check | SEC-18 | `storage.js`, upload routes, admin views | M | Medium | Old URLs still viewable by admins |

### Improve Later

| # | Action | Reason | Effort |
|---|---|---|---|
| 18 | Self-service password reset (email or OTP) | FEAT-01 | M |
| 19 | Per-page metadata, robots, sitemap, OG, custom 404/error | SEO-01 to SEO-04 | S |
| 20 | Server components for public pages; lazy-load the map; `next/image`; resize logo; reduce fonts | PERF-01/02/06, OE-09 | M |
| 21 | `prisma migrate`, documented backups and restore, error monitoring | DEP-02/03/05 | M |
| 22 | Privacy policy and data-retention statement | DATA-01 | S |
| 23 | Merge registration payment storage; drop the `_id` shim | OE-03/04 | L |
| 24 | Keyboard, contrast, and screen-reader pass; step-wise payment form | A11Y-*, UX-01 | M |
| 25 | Update READMEs and stale config comments | DEP-04, OE-07 | S |

---

## 22. Video-Relevant Features Verified in the Codebase

No video or demo script was supplied with the audit request. The features below are the ones most likely to appear in a demo, with their verification state:

| Feature | Verified in code | Caveat for demos |
|---|---|---|
| Bilingual Hindi/English toggle | Yes — `LanguageContext.js`, `translations.js` | `<html lang>` updates only after hydration |
| Registration with screenshot OCR auto-fill | Yes — `PaymentProofUpload.js` | OCR is advisory; tested only on synthetic receipts |
| Member dashboard, receipt PDF, ID card | Yes — `dashboard/*`, `lib/receipt.js` | — |
| Campaign donation incl. guests + email receipt | Yes — `donate/[id]`, `payments.routes.js` | Needs Gmail env in production |
| Bank-SMS auto-verification | Code present | Needs webhook secret and device (not verifiable here) |
| District, division, state scoped admin panel | Yes — `districtScope.js` | See SEC-01 |
| Officials directory with leadership carousels | Yes — `officials`, `LeadershipCarousel.js` | — |
| Awareness posts (admin-managed) | Yes — `awareness.routes.js`, `AwarenessSection.js` | — |
| India network map from DB states | Yes — `IndiaMap.js`, `page.js` | Counts Delhi (UT) as a state |
| PWA install and offline page | Yes — `sw.js`, `PWARegister.js`, `/offline` | — |

---

## 23. Outstanding Questions and Limitations

1. **Deployed version:** the audit is of commit `b01237c`. I could not confirm that the VPS API runs the same code. All *Confirmed* backend findings assume it does.
2. **Production configuration:** whether `BANK_SMS_WEBHOOK_SECRET`, `ADMIN_NOTIFY_EMAIL`, and the Gmail credentials are set in production, and what `CORS_ORIGINS` contains, could not be checked.
3. **Seeded admin password:** whether it was rotated is unknown (SEC-15).
4. **Repository visibility:** the GitHub repository could not be resolved with the available `gh` session, so it is unknown whether it is public.
5. **Policy questions for the organisation:** the exact renewal-window rule (BUG-02), and whether the published benefit amounts (death assistance range, insurance, mediclaim) are current.
6. **Not performed:** browser automation, Core Web Vitals measurement, accessibility tooling, load testing, inspection of database records (duplicates, data quality), Supabase bucket policy review, Nginx config review, and server log review.
7. **Methodology:** "unused" findings rely on static `grep` of imports and string keys. Dynamic key construction could hide a few uses (OE-06 is marked INVESTIGATE for that reason).
8. **Changes made during this audit:** only this report file was created. A temporary build directory (`frontend/.next-build`, git-ignored) was created and deleted. No application source, configuration, dependencies, or data were modified, and nothing was committed or pushed.
