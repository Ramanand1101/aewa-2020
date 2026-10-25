# AEWA — Decisions Needed from Administrators

**Prepared:** 26 Oct 2026 · **Context:** security remediation of the AEWA website (see `docs/aewa-website-audit.md`)

The technical fixes are done wherever the rule was already clear. The questions below are **policy**, and the website's behaviour depends on the answers. For each one, nothing has been changed beyond what the "Current behaviour" line describes. Each decision unblocks a specific code change, listed under "What happens after you decide".

---

## 1. Does a renewal paid in November cover the following year?

**Why it matters:** the published rules say to pay in November so that cover runs "for the full year (365 days)" (Niyamawali rule 2 and the Vyawastha page). The website currently does the opposite: any payment made on or before 30 November is covered only **until that same 30 November**. A member who renews on 15 November, as the rules instruct, becomes "pending" again on 1 December.

**Current behaviour:** cover always ends on the next 30 November on or after the payment date. This applies to new registrations, bank-confirmed renewals, and admin-approved renewals.

| Option | What it means | Consequences |
|---|---|---|
| **A. Keep the code, change the published rules** | Cover ends on the coming 30 Nov; paying in November buys only the rest of November. | Matches today's software, but members who follow the old rule lose cover on 1 Dec. The rules text on three pages must be rewritten. |
| **B. November payments roll to the next year** *(recommended)* | A payment from 1 November onward is covered until 30 November of the **next** year. | Matches the published rules. Someone joining on 1 Nov gets about 13 months, which is the rule's intent. |
| **C. Configurable renewal window** | An admin sets the date the next cycle opens (for example 1 Oct or 1 Nov). | Most flexible. Needs a small settings change in the admin panel. |

**What happens after you decide:** one function changes (`backend/src/lib/membership.js` → `nextExpiryDate`), which the registration, renewal-verification, and admin-approval code all use, plus the rule text if option A is chosen. No data migration is needed. Existing `validUntil` dates stay as they are unless you also ask for a one-off correction.

**Recommendation:** **B**, because it is what members have been told.

---

## 2. Can an admin approve a lapsed member's renewal without a bank-confirmed payment?

**Why it matters:** a renewal now activates a membership only in two ways: the bank's credit SMS is matched automatically, or an admin approves the member. Admin approval currently needs no evidence at all.

**Current behaviour:** any admin with the *Members* permission, within their district, division, or state, can set a lapsed member to Active. That also starts a new cover period. No reason is recorded, and approval does not require a submitted renewal payment.

| Option | What it means | Consequences |
|---|---|---|
| **A. Keep as is** | Admins approve at their discretion. | Simple, but a member can be renewed without paying, and nothing records why. |
| **B. Approval needs a submitted renewal of at least the fee** *(recommended)* | The admin can approve only when the member has a pending renewal payment for at least the fee. The admin's name, the date, and a short note are saved with the payment. | Keeps manual approval for when the bank SMS doesn't arrive, with an audit trail. Needs a small database change (approval fields on `Payment`). |
| **C. Bank confirmation only** | No manual approval of renewals. | Strongest control, but renewals stall whenever the SMS forwarder phone is offline or the bank's SMS format changes. |

**Documented conditions to use with option B:** the screenshot shows the AEWA account as payee, the amount is at least the fee, the date falls within the renewal window, and the transaction ID is not already used. The website already enforces the last two.

**Recommendation:** **B**.

---

## 3. May members change their own posting district?

**Why it matters:** a member's posting district decides which district team manages them, including approvals and Sahyog and Kanyadan reviews.

**Current behaviour:** members can change their own state and posting district on *Edit Profile*. Team admins can't change their own district, because it defines their jurisdiction; that was fixed as a security issue.

| Option | What it means | Consequences |
|---|---|---|
| **A. Keep self-service** | Members update it when they are transferred. | Convenient. A member could also move away from a district team on purpose, for example during a dispute. |
| **B. Change needs approval** *(recommended if district teams verify members)* | The member requests a new district; the new or old district team approves. | Clear accountability. Needs a "change request" feature. |
| **C. Self-service within the same state only** | Cross-state moves go through the state team or a super admin. | A middle ground with smaller changes. |

**Recommendation:** **B** if district teams are responsible for verifying members. Otherwise **A**, with the change recorded and both district teams notified.

---

## 4. Can pending or suspended members apply for Kanyadan?

**Why it matters:** Kanyadan is a benefit. The Vyawastha page says benefits "may be temporarily suspended" if a member hasn't renewed.

**Current behaviour:** any logged-in account that has a membership ID can apply, whatever its status (pending, lapsed, or suspended). Applications are reviewed by admins anyway.

| Option | What it means | Consequences |
|---|---|---|
| **A. Active members only** *(recommended)* | Pending, lapsed, and suspended accounts are refused, with a message explaining why. | Matches the benefit rules and reduces invalid applications. Lapsed members must renew first. |
| **B. Active, plus lapsed members within a grace period** | For example within 60 days after 30 Nov. | Kinder to late renewers. The grace period must be defined. |
| **C. Keep open to all** | Admins filter at review time. | No change. More admin workload. |

**Recommendation:** **A**, or **B** if AEWA already allows a grace period in practice.

---

## 5. How are wrong or unverified renewal payments corrected?

**Why it matters:** to stop duplicate claims, a lapsed member who has already submitted a renewal can't submit another while that one is waiting. If the first submission was wrong (wrong screenshot, wrong amount), they are currently stuck until an admin acts, and admins have no "reject this payment" action.

**Current behaviour:** a second renewal from a lapsed member is refused while one is pending. Active members renewing early are not limited. The transaction-ID duplicate check always applies.

| Option | What it means | Consequences |
|---|---|---|
| **A. Admins can reject a pending payment, with a reason** *(recommended)* | The rejected payment stays on record, marked rejected. The member sees the reason and can submit again. | Clean audit trail and clear feedback. Needs a payment status field (pending / approved / rejected) and an admin button. |
| **B. A new submission replaces the pending one** | The old one is marked "superseded" automatically. | Simple for members, but makes repeated guessing of IDs or amounts easier. |
| **C. Keep blocked; correct manually** | The member contacts the district team. | No change. Slow, and support-heavy. |

**Recommendation:** **A**. It pairs naturally with decision 2B, since both add review fields to payments in one database change.

---

## Other decisions raised by the audit

| Topic | Question | Current behaviour | Recommendation |
|---|---|---|---|
| Campaign totals (SEC-12) | Should the public "raised" amount include donations not yet confirmed? | It includes every submitted donation, using the amount the donor typed. | Show **confirmed** amounts publicly, optionally with "₹X awaiting confirmation" alongside. |
| Payment screenshot privacy (SEC-18) | Should payment screenshots be private? | They are stored in a public storage bucket under random links. | Make the bucket private and show screenshots to admins through short-lived links. This needs a Supabase configuration change plus code. |
| Team admin areas (BUG-03) | Should district, division, or state teams manage Gallery, Messages, Newsletter, Locations, Payment settings, or Registers? | Super admin only. These options were removed from Access Control because the server never allowed them. | Keep them super-admin only, especially Payment settings (bank details), unless there is a specific need. |
| Suspended accounts | Should a suspended account be able to log in at all? | It can log in and sees a "suspended" screen. | Keep, since it tells the member what happened, unless AEWA prefers a full block. |
