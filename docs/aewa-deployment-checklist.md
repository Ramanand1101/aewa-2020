# AEWA — Deployment Checklist (security remediation)

**Scope:** the uncommitted security fixes in the working tree (SEC-01 to SEC-04 plus the follow-up round; see `docs/aewa-website-audit.md`, "Remediation status").
**Status when written:** not committed, not deployed. Nothing in this checklist has been run against production.

Everyone involved should read sections 1–3 before starting. Work through the rest in order, ticking each box.

---

## 1. What is being deployed

**No database schema change.** `backend/prisma/schema.prisma` is untouched, so **no `prisma db push` or migration is needed**, and rolling back is a code-only operation.

### Backend (VPS — Express API)

| File | Change |
|---|---|
| `server.js` | `trust proxy` (loopback by default); stricter CORS via `src/config/cors.js`; per-endpoint rate limits via `src/middleware/rateLimits.js` |
| `src/middleware/auth.js` | Role re-read from the DB on every request; `requireAnyPermission`; permission keys trimmed to the enforced ones |
| `src/routes/users.routes.js` | Per-role field allow-lists on `PATCH /:id`; permission checks on member reads; delete refuses members with payments |
| `src/routes/payments.routes.js` | Renewal never self-activates (eligibility, fee, and duplicate checks); payment history scoped and permission-checked; guest input caps |
| `src/routes/bankSms.routes.js` | Activates a renewal only on a fee-sufficient bank match (in a transaction); matches UTRs stored as OCR candidates |
| `src/routes/kanyadan.routes.js` | Login required; own applications only; applicant and admin field allow-lists |
| `src/routes/auth.routes.js` | Collision-safe membership IDs, retried on conflict; duplicate email/phone/PAN → 409 |
| `src/routes/contact.routes.js` | Input length caps |
| `src/routes/upload.routes.js`, `src/config/storage.js` | Only real JPEG/PNG/WebP/GIF/AVIF accepted (checked by file bytes) |
| `src/lib/membership.js`, `src/lib/membershipId.js` | Renewal-eligibility, fee, and ID helpers |
| `scripts/delete-user.js` | Refuses users with payment records |
| `package.json` | `npm test` script (Node's built-in runner, no new dependencies) |
| `test/` | 66 regression tests (not needed on the server, harmless if present) |

### Frontend (Vercel — Next.js)

| File | Change |
|---|---|
| `src/app/admin/layout.js` | Super-admin-only areas no longer shown to team admins |
| `src/app/dashboard/kanyadan/page.js` | Lists own applications via `?mine=1`; no longer sends name or ID |
| `src/app/kanyadan/page.js` | Public form no longer asks for applicant name or membership ID |
| `src/app/dashboard/vyawastha/add/page.js` | No direct `lastContributionAt` write; sends `paidOn`; redirects with a "submitted" notice |
| `src/app/dashboard/vyawastha/page.js` | "Submitted, awaiting confirmation" notice; "Verified" only for bank-confirmed payments |
| `src/lib/translations.js` | Updated renewal-submitted message |

### Order matters: backend first, then the frontend immediately after

- **New backend + old frontend (the short window between the two deploys):**
  - The old renewal page's extra `PATCH lastContributionAt` now returns 403, *after* the payment was already saved, so members see an error even though the submission succeeded.
  - The old public Kanyadan form sends a typed name and ID, which is refused unless it matches the account.

  Keep this window to minutes.
- **New frontend + old backend:** the old backend ignores `?mine=1` and members would see an **empty** Kanyadan list. Never deploy the frontend first.

---

## 2. Before you start: backup and rollback plan

- [ ] **Code:** record the currently deployed backend commit on the VPS (`git rev-parse HEAD` in the app directory) and the current Vercel production deployment (Vercel dashboard → Deployments). Both are your rollback targets.
- [ ] **Database:** take a Supabase backup or snapshot, or confirm the latest automatic backup time (Supabase dashboard → Database → Backups). No schema change is expected, but this is the safety net if anything writes unexpected data.
- [ ] **Environment:** copy the VPS `.env` to a safe place **off the repository**. Never commit it.
- [ ] Pick a low-traffic time, and tell district teams that renewals now show "awaiting confirmation" until verified.

**Rollback (code-only, because there is no schema change):**

- **Backend:** check out the recorded previous commit, reinstall, and restart the process. See §4.
- **Frontend:** Vercel dashboard → previous production deployment → "Promote to Production" (or "Instant Rollback").
- Roll back **frontend first, then backend**: the reverse of the deploy order, for the same compatibility reasons.

---

## 3. Production environment variables (names only)

### Backend (`backend/.env` on the VPS)

| Variable | Required | Notes / check |
|---|---|---|
| `PORT` | yes | Must match the Nginx upstream port |
| `NODE_ENV` | **set to `production`** | **New effect:** when it isn't `production`, any `localhost` origin is allowed by CORS |
| `JWT_SECRET` | yes | Unchanged. Rotating it logs everyone out |
| `DATABASE_URL`, `DIRECT_URL` | yes | Unchanged |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `SUPABASE_BUCKET` | yes | Unchanged |
| `CORS_ORIGINS` | **yes — review** | Must list **every** real frontend origin (custom domain(s) and any `www.` variant). Only `https://aewa-2020-3v1d.vercel.app` is allowed automatically. Other `*.vercel.app` sites are **no longer** accepted |
| `CORS_ALLOW_VERCEL_PREVIEWS` | optional (new) | `true` to let this project's Vercel preview URLs call the API. Leave unset in production unless previews must hit the production API |
| `TRUST_PROXY` | optional (new) | Leave unset when Nginx runs on the same server and proxies to `127.0.0.1`. Otherwise set the proxy's IP or subnet, or a hop count. `true` is deliberately ignored |
| `BANK_SMS_WEBHOOK_SECRET` | **needed for automatic renewals** | Without it, the webhook refuses everything and every renewal waits for admin approval |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `ADMIN_NOTIFY_EMAIL` | for email | Unchanged |

### Frontend (Vercel → Project → Settings → Environment Variables, Production)

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_API_URL` | The API's public HTTPS URL. Unchanged |
| `NEXT_PUBLIC_SITE_NAME`, `NEXT_PUBLIC_ORG_REG_NO` | Unchanged |

---

## 4. Backend deployment (VPS)

**Shortcut:** `deploy/deploy-backend.sh` does steps 3–7 below and stops on anything unexpected (local edits on the server, a branch other than `main`, the API not coming back). Run it from your Mac: `ssh 72.61.225.218 'bash -s' < deploy/deploy-backend.sh`. It prints rollback commands at the end. Step 5's `CORS_ORIGINS` review is still yours: the script prints the value but doesn't change it.


1. [ ] Commit the changes on a branch, review the diff, and merge to `main`. **Separate step; not done yet.**
2. [ ] Local pre-flight on the merged commit:
   - `cd backend && npm ci && npm test` → expect **66 passing**.
   - `cd frontend && npm ci && npm run build` → expect "Compiled successfully".
3. [ ] On the VPS, in the backend directory: `git fetch && git checkout <merged commit>`.
4. [ ] `npm ci` (**not** `--omit=dev`: the `postinstall` step runs `prisma generate`, and the `prisma` CLI is a dev dependency). **Do not** run `prisma db push`, because nothing in the schema changed.
5. [ ] Update `.env` per §3: `NODE_ENV=production`, review `CORS_ORIGINS`, optional new variables.
6. [ ] **Process manager:** confirm what runs the API (pm2, systemd, or other; it isn't recorded in the repository).
   - [ ] Run it as a **single process**, *not* pm2 cluster mode. Rate-limit counters are in memory per process, so N processes means N times the limits.
   - [ ] Restart it the usual way (for example `pm2 restart <name>` or `systemctl restart <unit>`).
   - [ ] Check the logs show `✔ Postgres (Supabase) connected` and `✔ AEWA backend running on port …`.
7. [ ] **Nginx checks** (read-only; edit only if something is missing):
   - [ ] The upstream is `http://127.0.0.1:<PORT>` (loopback). If it uses a different address, set `TRUST_PROXY` to match.
   - [ ] `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` is present. Without it, every client shares one rate-limit bucket.
   - [ ] `client_max_body_size` is at least `8m` (the API accepts 8 MB base64 uploads).
   - [ ] Optional: `server_tokens off;` hides the Nginx version (SEC-23).
   - [ ] `sudo nginx -t` before any reload.

## 5. Frontend deployment (Vercel)

1. [ ] Only after the backend is live and its smoke tests (§7, backend part) pass.
2. [ ] Pushing or merging to the production branch triggers the Vercel build, or use the dashboard's "Redeploy".
3. [ ] Confirm the deployment is **Ready** and promoted to Production.

## 6. API URL, CORS and webhook verification

- [ ] From the browser on the production site, open DevTools → Network. API calls succeed, and there are no CORS errors in the console.
- [ ] From a terminal, a preflight from a foreign origin is refused (no `Access-Control-Allow-Origin` header in the response):
  `curl -s -D - -o /dev/null -X OPTIONS -H "Origin: https://evil-example.vercel.app" -H "Access-Control-Request-Method: GET" https://<api-host>/api/stats`
- [ ] The same check with each real frontend origin **does** echo it back.
- [ ] **Webhook:** confirm the SMS-forwarder app is configured with the `x-webhook-secret` header. After the next real credit SMS arrives, check that it was recorded as `matched` or `unmatched`. There is no admin page for this: use `GET /api/bank-sms` with a super-admin token, or read the `bank_sms` table in the Supabase dashboard. Don't send fake SMS to production.

## 7. Smoke tests after deployment

Use **test accounts created for this purpose**. Don't use real members' accounts, and don't make real payments.

**Backend (right after the backend deploy):**

- [ ] `GET /health` → `{"status":"ok"}`.
- [ ] `GET /api/kanyadan` with no login → **401**.
- [ ] Wrong password 11 times from one machine → the 11th returns **429**, and a correct login from another network still works.

**After both are deployed:**

- [ ] Log in as a test **member**:
  - [ ] Edit Profile → change the address → saves.
  - [ ] Kanyadan dashboard lists only own applications.
  - [ ] Public `/kanyadan` form submits without asking for an ID.
- [ ] As a test **member**, try a protected change through the API (for example `PATCH /api/users/<own id>` with `{"validUntil":"2099-11-30"}`) → **403**.
- [ ] As a test **district admin**: Members page loads; approve a test signup → it becomes Active; sidebar has no Gallery, Payments, Messages, Newsletter, Locations, or Registers.
- [ ] As a test **district admin**, try `PATCH /api/users/<own id>` with `{"permissions":["payments"]}` → **403**.
- [ ] As **super admin**: Access Control lists six permission areas; changing a test user's role still works; deleting a member who has payments shows the "suspend instead" message.
- [ ] Register a test account → it gets the next `AEWA-<cat>-NNNN` above the highest existing ID.
- [ ] Renewal as a **lapsed test member**: submit → the "awaiting confirmation" notice appears; the status stays pending; a second submission is refused. An admin approves → Active, with `validUntil` on the next 30 Nov.

## 8. Monitoring and rollback criteria

**Watch for the first 24–48 hours:**

- API logs: counts of **403**, **409**, and **429**.
  - A burst of 429s from many different members means `X-Forwarded-For` isn't reaching the API (§4 step 7), so everyone shares one bucket.
  - A burst of 403s on `PATCH /api/users` means a frontend payload still sends a protected field.
- Member or admin reports: "can't save profile", "can't see Kanyadan list", "renewal stuck".
- `bank_sms` records (via `GET /api/bank-sms` as super admin, or Supabase): matched vs unmatched over the next real payments.

**Roll back immediately (§2) if:**

- Members can't log in, or the site shows CORS errors for real users.
- Registrations fail in general. Expected exceptions: 409 for a genuinely duplicate email, phone, or PAN.
- Admins can't approve members or edit Kanyadan applications within their area.

**Don't roll back for these:** renewals waiting for confirmation, team admins losing Gallery or Payments menus, and deletions being refused for members with payments. These are the intended behaviour.

---

---

## 9. Additions from the third round (SEC-06/07/11/16/19)

These ship together with everything above. Read these items before deploying.

- [ ] **Everyone is logged out once.** Tokens now carry a password fingerprint (SEC-07), and tokens issued before this deploy don't have one, so every member and admin must log in again. Tell district teams in advance.
- [ ] **New optional backend variable:** `JWT_EXPIRES_IN`, default `7d` (was 30 days). Leave it unset unless AEWA wants a different session length.
- [ ] **New optional frontend build variable:** `CSP_REPORT_ONLY`. Leave it unset. Set it to `true` and redeploy **only** if a page breaks because of the new Content-Security-Policy, and report what broke.
- [ ] **Dependencies changed on both sides:**
  - Backend: `express` 4.22.3, `morgan` 1.12.1, `@supabase/supabase-js` 2.50.0, `proxy-addr` 2.0.8.
  - Frontend: lockfile only.

  Deploy with `npm ci` on both sides so the lockfiles are used exactly (backend: plain `npm ci`, see §4 step 4).
- [ ] **Registration and payments are stricter:**
  - The amount must be at least the configured fee.
  - The screenshot must have been uploaded through the site. Old cached form pages that send foreign URLs will get "please upload the screenshot again".

  Confirm in Admin → Payments that the **joining fees and vyawasthaFees are set correctly before deploying**: a wrong or zero fee now directly decides what is accepted.
- [ ] **Image optimizer disabled** (`/_next/image` returns 404). Nothing on the site uses it. All images are plain `<img>` tags.

**Extra smoke tests:**

- [ ] Response headers on the production site include `Content-Security-Policy`, `X-Frame-Options: DENY` and `X-Content-Type-Options: nosniff` (`curl -sI https://<frontend>/`).
- [ ] DevTools console on `/`, `/register` and a dashboard page: no "Content Security Policy" errors.
- [ ] Registration with a real screenshot: OCR still fills the amount and ID (the CSP allows the jsDelivr OCR files).
- [ ] Change the password on a test account: the session continues; the same account in another browser is logged out on its next request.
- [ ] Download a receipt PDF and the ID card from a test member's dashboard (jsPDF and its `dompurify` were updated).

**Roll back if:**

- [ ] OCR or any page fails because of CSP. First try `CSP_REPORT_ONLY=true` and redeploy the frontend; that keeps the other headers.
- [ ] Logins fail for accounts **after** they log in fresh. One forced re-login is expected.

## 10. Still open after this deployment

These are not blockers for this deploy, but they are tracked:

- Business decisions in `docs/aewa-business-decisions.md`: renewal cycle, approval rules, district changes, Kanyadan eligibility, payment rejection, and campaign totals.
- Next.js major upgrade (SEC-19): the remaining frontend advisories need Next ≥15.5.28 or 16.
- Private payment-screenshot storage (SEC-18): see `docs/aewa-sec18-private-screenshots-plan.md`.
