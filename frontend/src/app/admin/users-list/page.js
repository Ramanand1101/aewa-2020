"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAdminUser } from "../layout";
import LeafLoader from "@/components/LeafLoader";
import { ExpiryBadge, ContactButtons, MemberDetail } from "@/components/admin/MemberDetail";
import { bloodGroupLabel } from "@/lib/bloodGroup";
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

const csvEsc = (v) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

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

const ddmmyyyy = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;
};

// Excel auto-detects a plain "20/05/1990" cell as a date and redisplays it in
// whatever date format the user's own system is set to, hiding our DD/MM/YYYY
// behind their locale. Wrapping it as ="..." makes Excel treat it as a literal
// text formula result instead, so the sheet always shows DD/MM/YYYY.
const dobCell = (d) => {
  const s = ddmmyyyy(d);
  return s ? `="${s}"` : "";
};

// Member export layout — same columns for the Category A/B/C, Category D and
// combined A+B+C+D downloads, only the set of members included differs.
const MEMBER_HEAD = [
  "Member ID", "Name", "Post", "Gender", "Sum Assured", "Grade", "DOB (DDMMYYYY)", "Mobile Number", "Company Name",
  "HQ and Sub Headquarters", "Reference Person", "DOJ and Time", "Pan Card",
  "Blood Group", "Address", "Nominee", "Nominee Relation", "Payment", "Transaction ID"
];

function memberRow(u) {
  const hq = [u.headQuarter, u.subHeadquarter].filter(Boolean).join(" / ");
  return [
    u.membershipId,
    u.name,
    u.designation,
    u.gender,
    "5 Lakh",
    "Volunteer",
    dobCell(u.dob),
    u.phone,
    u.companyName,
    hq,
    u.referralSource,
    fmtDateTime(u.joinedAt || u.createdAt),
    u.pan,
    bloodGroupLabel(u.bloodGroup) || "",
    u.address,
    u.nomineeName,
    u.nomineeRelation,
    u.paymentAmount,
    u.paymentTransactionId
  ];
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
      // Same column layout for all three — the dropdown next to this button
      // just picks which members are included.
      const group =
        exportGroup === "D" ? all.filter((u) => u.userType === "D") :
        exportGroup === "ABC" ? all.filter((u) => ["A", "B", "C"].includes(u.userType)) :
        all;
      if (group.length === 0) {
        alert("No members match the current filters.");
        return;
      }
      downloadCsvLines(`aewa-members-${exportGroup}-${today}.csv`, MEMBER_HEAD, group.map(memberRow));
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
            <option value="ABCD">All (A, B, C & D)</option>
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
