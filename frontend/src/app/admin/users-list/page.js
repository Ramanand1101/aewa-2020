"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { openDonationReceipt } from "@/lib/receipt";
import { bloodGroupLabel } from "@/lib/bloodGroup";
import { useAdminUser } from "../layout";
import LeafLoader from "@/components/LeafLoader";
import {
  PageHeading,
  TableShell,
  Th,
  Td,
  EmptyRow,
  Pager,
  Toolbar,
  SelectField,
  DateField,
  SearchField,
  Badge,
  btn,
  fmtDate,
  fmtDateTime
} from "@/components/admin/ui";

const USER_TYPES = ["A", "B", "C", "D"];
const STATUS_OPTS = ["pending", "active", "suspended"];
const ROLE_LABEL = { member: "Member", district_team: "District Team", division_team: "Division Team", state_team: "State Team", super_admin: "Super Admin" };

const csvEsc = (v) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

const CSV_HEAD = [
  "Membership ID", "Name", "PAN", "Phone", "Email", "Category", "Status",
  "Address", "District", "Block", "Registered At",
  "Transaction ID", "Amount Paid", "OCR Match (payer device, unverified)", "Payment Screenshot URL"
];

function csvRow(u) {
  return [
    u.membershipId,
    u.name,
    u.pan,
    u.phone,
    u.email,
    u.userType,
    u.status,
    u.address,
    u.postingDistrict?.name,
    u.postingBlock?.name,
    fmtDateTime(u.joinedAt || u.createdAt),
    // Registration's own payment — same fields the detail view's top summary
    // shows (never overwritten by a later donation/vyawastha payment, see
    // schema.prisma's Payment model comment). A CSV cell can't hold an image,
    // so the screenshot is its URL — open it to view.
    u.paymentTransactionId,
    u.paymentAmount,
    u.paymentOcrVerified ? "Yes" : "No",
    u.paymentScreenshotUrl ? assetUrl(u.paymentScreenshotUrl) : ""
  ].map(csvEsc);
}

function downloadCsvLines(filename, headRow, rows) {
  const lines = [headRow.map(csvEsc).join(","), ...rows.map((r) => r.map(csvEsc).join(","))];
  // BOM so Excel opens the UTF-8 (Hindi names/addresses) correctly; CRLF line ends.
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function downloadCsv(filename, rows) {
  downloadCsvLines(filename, CSV_HEAD, rows);
}

const ddmmyyyy = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;
};

// The "GPA Sheet" (Group Personal Accident insurance) export format used to
// submit member data to the insurer — Category A/B/C share one layout;
// Category D's is still pending from the user and will get its own row
// builder + header once specified.
const GPA_ABC_HEAD = [
  "Sr. No.", "Employee Name", "Designation", "Gender", "Sum Insured", "Grade",
  "DOB DD/MM/YYYY", "Transaction No", "Date", "HQ where work", "Company Name",
  "Reference Person", "Joining Fee"
];

function gpaAbcRow(u, srNo) {
  return [
    srNo,
    u.name,
    u.designation,
    u.gender,
    u.paymentAmount,
    u.userType,
    ddmmyyyy(u.dob),
    u.paymentTransactionId,
    ddmmyyyy(u.joinedAt || u.createdAt),
    u.headQuarter,
    u.companyName,
    u.referralSource,
    u.paymentAmount
  ];
}

function Detail({ label, value }) {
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
function ExpiryBadge({ validUntil }) {
  if (!validUntil) return <span className="text-xs text-ink/35">—</span>;
  const due = new Date(validUntil);
  const daysLeft = Math.ceil((due - new Date()) / (1000 * 60 * 60 * 24));
  const dateStr = due.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const tone = daysLeft < 0 ? "bg-red-100 text-red-700" : daysLeft <= 30 ? "bg-saffron/15 text-saffron" : "bg-green/10 text-green";
  const label = daysLeft < 0 ? `Expired · ${dateStr}` : daysLeft === 0 ? "Expires today" : `${daysLeft}d left · ${dateStr}`;
  return <span className={`round-full inline-block whitespace-nowrap px-2.5 py-0.5 text-xs font-bold ${tone}`}>{label}</span>;
}

function ContactButtons({ u }) {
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

// The full field list shown when a row/card is expanded — shared by both the
// desktop table and the mobile card list so they never drift apart.
function MemberDetail({ u, otherPayments }) {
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
        <Detail label="OCR match (payer's device — not a verification)" value={u.paymentOcrVerified ? "Yes" : "No"} />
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
                <span className={p.ocrVerified ? "font-semibold text-green" : "text-ink/45"}>
                  {p.ocrVerified ? "OCR ✓" : "OCR ✗"}
                </span>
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

export default function AdminUsersListPage() {
  const admin = useAdminUser();
  const [filters, setFilters] = useState({ status: "", userType: "", district: "", q: "", dateFrom: "", dateTo: "" });
  const [page, setPage] = useState(1);
  const [districts, setDistricts] = useState([]);
  const [resp, setResp] = useState({ users: [], total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportGroup, setExportGroup] = useState("ABC");
  // Registration's own payment still reads straight off u.payment* (now
  // permanently isolated from donation/vyawastha — see Payment model comment
  // in schema.prisma). Every other payment purpose lives in its own Payment
  // row, fetched lazily per member the first time their row is expanded.
  const [otherPayments, setOtherPayments] = useState({}); // { [userId]: Payment[] }

  useEffect(() => {
    if (!openId || otherPayments[openId] !== undefined) return;
    apiFetch(`/api/payments/user/${openId}`)
      .then((d) => setOtherPayments((prev) => ({ ...prev, [openId]: (d.payments || []).filter((p) => p.purpose !== "registration") })))
      .catch(() => setOtherPayments((prev) => ({ ...prev, [openId]: [] })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  useEffect(() => {
    if (!admin) return;
    // Scope the filter's own options to what this admin can actually see —
    // otherwise a division/state admin can pick a district outside their
    // area and just get an empty (correctly-scoped) result, which reads as
    // a bug rather than "that district isn't yours."
    const params = new URLSearchParams();
    if (admin.role === "state_team" && admin.state) params.set("state", admin.state);
    if (admin.role === "division_team" && admin.division) params.set("division", admin.division);
    apiFetch(`/api/locations/districts${params.toString() ? `?${params}` : ""}`)
      .then((d) => setDistricts(d.districts || []))
      .catch(() => {});
  }, [admin]);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (filters.status) params.set("status", filters.status);
    if (filters.userType) params.set("userType", filters.userType);
    if (filters.district) params.set("district", filters.district);
    if (filters.q) params.set("q", filters.q);
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    apiFetch(`/api/users/admin/all?${params}`)
      .then(setResp)
      .catch(() => setResp({ users: [], total: 0, page: 1, pages: 1 }))
      .finally(() => setLoading(false));
  }, [page, filters]);

  useEffect(() => {
    // A date range only searches once both ends are picked — searching
    // after just "From" is set would run an open-ended query the user
    // hasn't actually asked for yet.
    const dateRangeHalfPicked = Boolean(filters.dateFrom) !== Boolean(filters.dateTo);
    if (dateRangeHalfPicked) return;
    // Show the loader the instant a filter/page changes, not just once the
    // (possibly debounced) fetch actually starts — otherwise the previous
    // filter's stale rows stay on screen for up to 300ms with no loader.
    setLoading(true);
    const id = setTimeout(load, filters.q ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, filters.q, filters.dateFrom, filters.dateTo]);

  function setFilter(key, value) {
    setPage(1);
    setOpenId(null);
    setFilters((f) => ({ ...f, [key]: value }));
  }

  // Exports every member matching the current filters — not just the page on
  // screen — looping /admin/all (capped at 100/request server-side) until done.
  async function exportCsv() {
    setExporting(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (filters.status) params.set("status", filters.status);
      if (filters.userType) params.set("userType", filters.userType);
      if (filters.district) params.set("district", filters.district);
      if (filters.q) params.set("q", filters.q);
      if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
      if (filters.dateTo) params.set("dateTo", filters.dateTo);

      let all = [];
      let p = 1;
      // eslint-disable-next-line no-constant-condition
      while (true) {
        params.set("page", String(p));
        const d = await apiFetch(`/api/users/admin/all?${params}`);
        all = all.concat(d.users || []);
        if (p >= (d.pages || 1)) break;
        p++;
      }

      const today = new Date().toISOString().slice(0, 10);
      // A/B/C and D use different GPA sheet layouts at this company — the
      // dropdown next to this button picks exactly one to download, never
      // both at once.
      if (exportGroup === "D") {
        const d = all.filter((u) => u.userType === "D");
        if (d.length === 0) {
          alert("No Category D members match the current filters.");
          return;
        }
        // Category D's GPA sheet layout hasn't been specified yet — falls
        // back to the general member export until that format is confirmed.
        downloadCsv(`aewa-members-D-${today}.csv`, d.map(csvRow));
      } else {
        const abc = all.filter((u) => ["A", "B", "C"].includes(u.userType));
        if (abc.length === 0) {
          alert("No Category A/B/C members match the current filters.");
          return;
        }
        downloadCsvLines(`aewa-gpa-ABC-${today}.csv`, GPA_ABC_HEAD, abc.map((u, i) => gpaAbcRow(u, i + 1)));
      }
    } catch (e) {
      alert(e.message || "Export failed");
    } finally {
      setExporting(false);
    }
  }

  const startIndex = (resp.page - 1) * 25;

  return (
    <div>
      <PageHeading
        title="Users List"
        subtitle={`${resp.total.toLocaleString("en-IN")} registered member${resp.total === 1 ? "" : "s"} — click a row for full details.`}
      >
        <div className="flex items-center gap-2">
          <select
            value={exportGroup}
            onChange={(e) => setExportGroup(e.target.value)}
            className="rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm text-ink focus:border-saffron focus:outline-none"
          >
            <option value="ABC">Category A, B, C</option>
            <option value="D">Category D</option>
          </select>
          <button onClick={exportCsv} disabled={exporting || resp.total === 0} className={btn("ghost")}>
            {exporting ? "Exporting…" : "Download CSV"}
          </button>
        </div>
      </PageHeading>

      <Toolbar>
        <SelectField label="Status" value={filters.status} onChange={(v) => setFilter("status", v)} options={STATUS_OPTS} />
        <SelectField
          label="Category"
          value={filters.userType}
          onChange={(v) => setFilter("userType", v)}
          options={USER_TYPES.map((c) => ({ value: c, label: c }))}
        />
        {admin?.role !== "district_team" && (
          <SelectField
            label="District"
            value={filters.district}
            onChange={(v) => setFilter("district", v)}
            options={districts.map((d) => ({ value: d._id, label: d.name }))}
          />
        )}
        <DateField label="From" value={filters.dateFrom} onChange={(v) => setFilter("dateFrom", v)} />
        <DateField label="To" value={filters.dateTo} onChange={(v) => setFilter("dateTo", v)} />
        <SearchField value={filters.q} onChange={(v) => setFilter("q", v)} placeholder="Name, ID, PAN, phone, email" />
      </Toolbar>

      {/* Mobile: tap-to-expand cards — a table with most columns hidden
          below sm left PAN/Address/District/Registered permanently
          unreachable on a phone, unlike the sm+ table's overflow-x scroll
          pattern elsewhere in admin. */}
      <div className="mt-4 space-y-3 sm:hidden">
        {loading ? (
          <LeafLoader />
        ) : resp.users.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink/50">No members found.</p>
        ) : (
          resp.users.map((u, i) => (
            <div key={u._id} className="round-xl overflow-hidden border border-ink/10 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setOpenId(openId === u._id ? null : u._id)}
                className={`flex w-full items-start justify-between gap-3 p-4 text-left ${openId === u._id ? "bg-navy/5" : ""}`}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-ink/40">
                    #{startIndex + i + 1} · {u.membershipId || "—"}
                  </p>
                  <p className="truncate font-bold text-ink">{u.name}</p>
                  <p className="mt-0.5 truncate text-xs text-ink/60">
                    {u.postingDistrict?.name || "—"}
                    {u.postingBlock?.name ? ` · ${u.postingBlock.name}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Badge>{u.status}</Badge>
                  <span className="text-xs font-semibold text-ink/70">Cat. {u.userType}</span>
                  <ExpiryBadge validUntil={u.validUntil} />
                </div>
              </button>
              <div className="flex items-center justify-end gap-1.5 border-t border-ink/10 px-4 py-2">
                <ContactButtons u={u} />
              </div>
              {openId === u._id && (
                <div className="border-t border-ink/10 bg-navy/[0.03] p-4">
                  <MemberDetail u={u} otherPayments={otherPayments[u._id]} />
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* sm+ : the full table, all columns reachable (scrollable on narrower
          tablets via TableShell's overflow-x-auto wrapper). */}
      <div className="hidden sm:block">
        <TableShell
          head={
            <>
              <Th>#</Th>
              <Th>PAN</Th>
              <Th>Name</Th>
              <Th>Address</Th>
              <Th>District</Th>
              <Th>Block</Th>
              <Th>Category</Th>
              <Th>Status</Th>
              <Th>Registered</Th>
              <Th>Expiry</Th>
              <Th>Contact</Th>
            </>
          }
        >
          {loading ? (
            <EmptyRow colSpan={11}><LeafLoader /></EmptyRow>
          ) : resp.users.length === 0 ? (
            <EmptyRow colSpan={11}>No members found.</EmptyRow>
          ) : (
            resp.users.map((u, i) => (
              <Fragment key={u._id}>
                <tr
                  onClick={() => setOpenId(openId === u._id ? null : u._id)}
                  className={`cursor-pointer hover:bg-navy/[0.03] ${openId === u._id ? "bg-navy/5" : ""}`}
                >
                  <Td className="text-ink/50">{startIndex + i + 1}</Td>
                  <Td className="font-mono text-xs">{u.pan || "—"}</Td>
                  <Td className="font-medium text-ink">{u.name}</Td>
                  <Td className="max-w-xs text-xs text-ink/70">{u.address || "—"}</Td>
                  <Td>{u.postingDistrict?.name || "—"}</Td>
                  <Td>{u.postingBlock?.name || "—"}</Td>
                  <Td>{u.userType}</Td>
                  <Td>
                    <Badge>{u.status}</Badge>
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-ink/60">{fmtDateTime(u.joinedAt || u.createdAt)}</Td>
                  <Td><ExpiryBadge validUntil={u.validUntil} /></Td>
                  <Td><ContactButtons u={u} /></Td>
                </tr>
                {openId === u._id && (
                  <tr className="bg-navy/[0.03]">
                    <td colSpan={11} className="px-4 py-5">
                      <MemberDetail u={u} otherPayments={otherPayments[u._id]} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))
          )}
        </TableShell>
      </div>

      <Pager page={resp.page || page} pages={resp.pages} onPage={setPage} />
    </div>
  );
}
