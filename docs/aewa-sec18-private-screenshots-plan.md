# SEC-18 — Making Payment Screenshots Private: Migration Plan

**Status:** plan only, not implemented. **Nothing in Supabase, the database, or production has been changed.**
**Needs:** administrator approval, a Supabase configuration change (new bucket), one database schema change, and a supervised data migration.

---

## 1. Current situation (verified in code, commit `b373004` + this round)

- **One bucket for everything.** `SUPABASE_BUCKET` (default `aewa`) is a **public** bucket. `backend/src/config/storage.js#saveImage` writes every upload there, in these folders:

  | Folder | Content | Must stay public? |
  |---|---|---|
  | `payment-screenshots/` | Payment proofs (bank or UPI app screens: names, phone numbers, UPI IDs, amounts) | **No: this is the sensitive data** |
  | `gallery/`, `site/`, `campaigns/`, `officials/` | Website content | Yes |
  | `users/` (sent as `nsct/users`) | Member profile photos | Yes (shown on ID card and profile) |
  | `payment/` | AEWA's own payment QR code | Yes |

  **So the existing bucket cannot just be switched to private.** That would break every image on the website.
- **What links to screenshots:** `User.paymentScreenshotUrl` (registration) and `Payment.screenshotUrl` (registration, donation, renewal, and campaign, including guest donations). Both store a **full public URL**.
- **Where screenshots are shown:**
  - `frontend/src/app/admin/users-list/page.js`: the registration screenshot, each payment's screenshot, and the URL in the CSV export.
  - `frontend/src/app/dashboard/sahyog/page.js` and `dashboard/vyawastha/page.js`: the member's own screenshots.
  - All three use `<a href>` / `<img src>` with `assetUrl(url)`.
- **Older URL formats may exist** from before Supabase: `res.cloudinary.com/...`, and relative `/uploads/...` paths served by the old backend. Data from the Mongo era was copied verbatim. The migration must handle all three.
- **Exposure today:** URLs are long and random (`<timestamp>-<12 hex>.<ext>`), so they can't be guessed. But anyone who ever sees a URL (an exported CSV, a forwarded link, browser history, or an admin's screen share) can open it forever, with no login.
- **What this round already did:** uploads must really be images (checked by file signature), and every payment submission must reference a URL from this API's own `payment-screenshots/` folder (`isOwnPaymentScreenshotUrl`).

## 2. Target design

1. A **new private bucket**, for example `aewa-payment-proofs`, with **no public access and no anon or authenticated storage policies**. Only the backend's service-role key can read or write it. The existing `aewa` bucket stays public for website content.
2. Uploads to `/api/upload/payment-screenshot` go to the private bucket. The API returns an opaque **object reference** such as `sbp:payment-screenshots/<file>`, never a URL.
3. The database stores that **reference** in new columns, `User.paymentScreenshotPath` and `Payment.screenshotPath`. The old `*Url` columns are kept untouched until the migration is verified, so it can be rolled back.
4. A new authenticated endpoint, `GET /api/payments/:id/screenshot` (plus a registration equivalent), works as follows:
   - **Who may view:** the payment's owner; a super admin; or a team admin with the `members` or `users-list` permission whose district scope includes the member, which is the same rule as `GET /api/payments/user/:id` (SEC-13). Guest campaign donations: super admin, or admins with the `campaigns` permission.
   - It returns a **short-lived signed URL** (`createSignedUrl(path, 300)`, valid 5 minutes) or streams the image. The signed URL is never stored.
   - Every view is logged (who, which payment, when). This is an audit trail that doesn't exist today.
5. The frontend fetches the signed URL on demand when "View screenshot" is clicked. The CSV export lists the payment ID instead of a URL.
6. `isOwnPaymentScreenshotUrl` is replaced by an `isOwnPaymentScreenshotRef` check on the new reference format.

The CSP already allows `https://*.supabase.co` for images, so signed URLs need no header change.

## 3. Migration steps (each needs sign-off before running)

| # | Step | Where | Reversible? |
|---|---|---|---|
| 0 | **Approve** this plan; choose who may view screenshots (§2.4) and the retention period (§6). | AEWA admins | — |
| 1 | **Backup:** full Supabase database backup, and an export or list of every object under `aewa/payment-screenshots/`. | Supabase dashboard | — |
| 2 | **Create the private bucket** with no policies. Add `SUPABASE_PRIVATE_BUCKET` to the backend `.env`. | Supabase dashboard + VPS `.env` | Yes (delete the empty bucket) |
| 3 | **Schema:** add nullable `paymentScreenshotPath` (User) and `screenshotPath` (Payment). Additive only; nothing is dropped. Apply with the team's reviewed migration process; this repository currently uses `prisma db push`, see audit DEP-02. | Database | Yes (drop the new columns) |
| 4 | **Deploy code that writes both:** new uploads go to the private bucket and store the reference. Readers prefer `*Path`, fall back to `*Url`. The new view endpoint is added. | Backend + frontend | Yes (redeploy previous) |
| 5 | **Copy existing screenshots** with a one-off script (`scripts/migrate-screenshots-private.js`, to be written). For each row with a `*Url` and no `*Path`: download the object (Supabase public URL, Cloudinary, or old `/uploads/` path), upload it to the private bucket under the same file name, then set `*Path`. Requirements: **dry-run mode first** (counts only), batches of 50, resumable, logging failures without stopping, and never deleting anything. | Script run by an admin | Yes (`*Url` untouched) |
| 6 | **Verify:** row counts with `*Url` equal rows with `*Path` (minus logged failures); spot-check 20 screenshots through the new endpoint as an owner, a scoped admin, and an out-of-scope admin (must be refused); confirm the frontend no longer renders any `*Url`. | Manual | — |
| 7 | **Stop exposing old URLs:** the API stops returning `paymentScreenshotUrl` / `screenshotUrl` in responses (strip them in serializers). | Backend | Yes |
| 8 | **Close the exposure:** after a waiting period of about 30 days with no problems, **delete** the objects under the public `aewa/payment-screenshots/`. Until this step, every old URL still works for anyone who has it. **Only this step actually ends the public exposure.** | Script, with explicit approval | **No.** Make sure the private copies and the backup are verified first |
| 9 | Later, drop the old `*Url` columns in a separate reviewed migration. | Database | No |

## 4. Access permissions summary

| Viewer | Own registration and payments | Other members' screenshots | Guest campaign donations |
|---|---|---|---|
| Member | ✅ | ❌ | ❌ |
| Team admin with `members` or `users-list` | ✅ | ✅ in their district/division/state only | ❌ |
| Team admin with `campaigns` | ✅ | ❌ | ✅ in their scope (needs a decision: guests have no district) |
| Super admin | ✅ | ✅ | ✅ |
| Anyone with an old public URL | Until step 8 | Until step 8 | Until step 8 |

## 5. Risks and how they're handled

- **Website images breaking:** avoided by using a *new* bucket. The public bucket and its policies are not touched until step 8, which deletes only `payment-screenshots/`.
- **Lost screenshots during the copy:** the copy never deletes; old URLs keep working until step 8; and there is a backup (step 1).
- **Legacy URLs that no longer resolve** (old Cloudinary or `/uploads/` files): logged as failures in step 5 and reported to admins. Those rows keep their old URL. Nothing is lost compared with today.
- **Admin workload:** "View screenshot" becomes a click that loads a signed link, a little slower than today's inline thumbnail.
- **Bank-SMS matching** doesn't use screenshots, so it's unaffected.

## 6. Decisions needed before implementation

1. Who may view screenshots, particularly guest donations, which have no district (§4).
2. **Retention:** how long payment screenshots are kept, for example 7 years for financial records, or until membership ends. This affects step 8 and future cleanup.
3. The waiting period before step 8 deletes the public copies.
4. Whether the CSV export should still include anything screenshot-related (recommended: payment ID only).

## 7. Estimated effort

Backend endpoint and upload change, frontend "view" buttons, migration script with dry-run, and tests: **about 2–3 days of development**, plus the supervised migration run and the waiting period.
