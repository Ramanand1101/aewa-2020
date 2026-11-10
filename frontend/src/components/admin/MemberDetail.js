import { assetUrl } from "@/lib/api";
import { openDonationReceipt } from "@/lib/receipt";
import { bloodGroupLabel } from "@/lib/bloodGroup";
import { Badge, fmtDate, fmtDateTime } from "@/components/admin/ui";
import { formatValidUntil } from "@/lib/validity";

const ROLE_LABEL = {
  member: "Member",
  district_team: "District Team",
  division_team: "Division Team",
  state_team: "State Team",
  super_admin: "Super Admin"
};

export function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink/45">{label}</dt>
      <dd className="text-sm text-ink/80">{value || "—"}</dd>
    </div>
  );
}

// Membership runs on a fixed 30 Nov cutoff every year (see backend's
// membership.js) — this just renders whatever validUntil the API already
// sent, colour-coded by how close/past it is.
export function ExpiryBadge({ validUntil }) {
  if (!validUntil) return <span className="text-xs text-ink/35">—</span>;
  const due = new Date(validUntil);
  const daysLeft = Math.ceil((due - new Date()) / (1000 * 60 * 60 * 24));
  const dateStr = formatValidUntil(due);
  const tone = daysLeft < 0 ? "bg-red-100 text-red-700" : daysLeft <= 30 ? "bg-saffron/15 text-saffron" : "bg-green/10 text-green";
  const label = daysLeft < 0 ? `Expired · ${dateStr}` : daysLeft === 0 ? "Expires today" : `${daysLeft}d left · ${dateStr}`;
  return <span className={`round-full inline-block whitespace-nowrap px-2.5 py-0.5 text-xs font-bold ${tone}`}>{label}</span>;
}

export function ContactButtons({ u }) {
  return (
    <div className="flex gap-1.5" onClick={(e) => e.stopPropagation()}>
      {u.phone && (
        <a
          href={`tel:${u.phone}`}
          title={`Call ${u.phone}`}
          className="round-full flex h-7 w-7 items-center justify-center border border-ink/15 text-ink/60 transition hover:border-green hover:text-green"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1-9.4 0-17-7.6-17-17 0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.4 0 .8-.2 1L6.6 10.8z"/></svg>
        </a>
      )}
      {u.email && (
        <a
          href={`mailto:${u.email}?subject=${encodeURIComponent("AEWA Membership")}`}
          title={`Email ${u.email}`}
          className="round-full flex h-7 w-7 items-center justify-center border border-ink/15 text-ink/60 transition hover:border-saffron hover:text-saffron"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16v16H4V4zm0 2l8 6 8-6"/></svg>
        </a>
      )}
    </div>
  );
}

// The full field list shown when a row/card is expanded — shared by every
// admin screen that lists members (Users List, Members) so they never drift
// apart.
export function MemberDetail({ u, otherPayments }) {
  return (
    <>
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Membership ID" value={u.membershipId} />
        <Detail label="PAN" value={u.pan} />
        <Detail label="Father / Husband" value={u.fatherOrHusbandName} />
        <Detail label="Phone" value={u.phone} />
        <Detail label="Email" value={u.email} />
        <Detail label="Gender" value={u.gender} />
        <Detail label="Blood Group" value={bloodGroupLabel(u.bloodGroup)} />
        <Detail label="Date of Birth" value={u.dob ? fmtDate(u.dob) : "—"} />
        <Detail label="Designation" value={u.designation} />
        <Detail label="Head Quarter" value={u.headQuarter} />
        {u.userType === "D" && <Detail label="Sub-Headquarter/Tehsil" value={u.subHeadquarter} />}
        <Detail label="Company Name" value={u.companyName} />
        {(u.profession || u.workplace) && (
          <>
            <Detail label="Profession (legacy)" value={u.profession} />
            <Detail label="Workplace (legacy)" value={u.workplace} />
          </>
        )}
        <Detail label="Full Address" value={u.address} />
        <Detail label="Pincode" value={u.pincode} />
        <Detail label="State" value={u.state} />
        <Detail label="Posting District" value={u.postingDistrict?.name} />
        <Detail label="Posting Block" value={u.postingBlock?.name} />
        <Detail label="Nominee Name" value={u.nomineeName} />
        <Detail label="Nominee Relation" value={u.nomineeRelation} />
        <Detail label="Nominee Mobile" value={u.nomineeMobile} />
        <Detail label="Referral Source" value={u.referralSource} />
        <Detail label="Role" value={ROLE_LABEL[u.role] || u.role} />
        <Detail label="Registered At" value={fmtDateTime(u.joinedAt || u.createdAt)} />
        <Detail label="Membership Valid Until" value={<ExpiryBadge validUntil={u.validUntil} />} />
        <Detail label="Transaction ID" value={u.paymentTransactionId} />
        <Detail label="Amount Paid" value={u.paymentAmount ? "₹" + Number(u.paymentAmount).toLocaleString("en-IN") : "—"} />
        <Detail label="Receipt Sr. No." value={u.payments?.[0]?.srNo} />
        {/* Members who paid the old way (QR + screenshot) have a screenshot
            and an OCR result; online (Cashfree) payments have neither — the
            gateway itself confirmed those. */}
        {u.paymentScreenshotUrl ? (
          <Detail label="OCR match (payer's device — not a verification)" value={u.paymentOcrVerified ? "Yes" : "No"} />
        ) : u.paymentTransactionId ? (
          <Detail label="Payment Method" value="Online (Cashfree) — confirmed by the gateway" />
        ) : null}
        <Detail label="Bank Verified" value={u.paymentBankVerified ? "Yes" : "No — needs manual check"} />
      </dl>
      {(u.paymentTransactionId || u.paymentAmount || u.paymentScreenshotUrl) && (
        <div className="mt-4 flex flex-wrap items-start gap-6">
          {u.paymentScreenshotUrl && (
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-ink/45">Payment Screenshot</dt>
              <a href={assetUrl(u.paymentScreenshotUrl)} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={assetUrl(u.paymentScreenshotUrl)}
                  alt="Payment screenshot"
                  className="mt-1 max-h-48 border border-ink/10"
                />
              </a>
            </div>
          )}
          <button
            onClick={() => openDonationReceipt(u, u.paymentAmount, fmtDate(u.lastContributionAt || u.updatedAt), u.payments?.[0]?.srNo)}
            className="mt-1 shrink-0 rounded-lg bg-green px-4 py-2 text-xs font-bold text-white transition hover:brightness-110"
          >
            Download Receipt
          </button>
        </div>
      )}
      {otherPayments?.length > 0 && (
        <div className="mt-5 border-t border-ink/10 pt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/45">Other Payments ({otherPayments.length})</p>
          <div className="mt-2 space-y-2">
            {otherPayments.map((p) => (
              <div key={p._id || p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                <Badge>{p.purpose}</Badge>
                {p.srNo != null && <span className="font-mono text-ink/50">Sr. No. {p.srNo}</span>}
                <span className="text-ink/60">{fmtDateTime(p.createdAt)}</span>
                <span className="font-semibold text-ink">{p.amount ? "₹" + Number(p.amount).toLocaleString("en-IN") : "—"}</span>
                <span className="break-anywhere text-ink/70">{p.transactionId || "—"}</span>
                {p.screenshotUrl ? (
                  <span className={p.ocrVerified ? "font-semibold text-green" : "text-ink/45"}>
                    {p.ocrVerified ? "OCR ✓" : "OCR ✗"}
                  </span>
                ) : /Cashfree/.test(p.notes || "") ? (
                  <span className="font-semibold text-green">Online (Cashfree) ✓</span>
                ) : null}
                {p.screenshotUrl && (
                  <a href={assetUrl(p.screenshotUrl)} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
                    screenshot
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
