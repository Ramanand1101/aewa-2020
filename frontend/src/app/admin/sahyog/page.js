"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAdminUser } from "../layout";
import LeafLoader from "@/components/LeafLoader";
import {
  Badge,
  TableShell,
  Th,
  Td,
  EmptyRow,
  Toolbar,
  SelectField,
  PageHeading,
  fmtDate,
  fmtINR,
  btn
} from "@/components/admin/ui";

const REASONS = ["death", "medical", "kanyadan", "education", "other"];
const CATEGORIES = ["A", "B", "C", "D"];

const BLANK = {
  alertNumber: "",
  memberName: "",
  membershipId: "",
  district: "",
  category: "A",
  reason: "death",
  amountCollected: "",
  beneficiaryName: "",
  remarks: ""
};

// CSV import/export — same shape used elsewhere in admin (e.g. Registers,
// Users List): Alert Number/Date are optional (auto-filled server-side/
// today if left blank), everything else matches the single-case form above.
const CSV_COLS = [
  "alertNumber", "memberName", "membershipId", "district", "category",
  "reason", "amountCollected", "beneficiaryName", "status", "remarks", "date"
];
const CSV_HEAD = [
  "Alert Number", "Member Name", "Membership ID", "District", "Category",
  "Reason", "Amount Collected", "Beneficiary Name", "Status", "Remarks", "Date"
];

const csvEsc = (v) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

// Split one CSV line into fields, honouring quotes and escaped quotes ("").
function csvSplit(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

function parseCsvRows(text) {
  const HEAD = /^alert\s*number$/i;
  return text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l, i) => !(i === 0 && HEAD.test(csvSplit(l)[0] || "")))
    .map((line) => {
      const cells = csvSplit(line);
      const o = {};
      CSV_COLS.forEach((c, i) => { o[c] = (cells[i] || "").trim(); });
      return o;
    });
}

function downloadCsv(filename, lines) {
  // BOM so Excel opens the UTF-8 (Hindi names) correctly; CRLF line ends.
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

function downloadTemplate() {
  const example = [
    "", "श्री कृष्ण कुमार पाठक", "", "Ayodhya", "A",
    "medical", "50000", "", "ongoing", "फिट्टो सीड्स · बैक बोन", ""
  ];
  downloadCsv("aewa-sahyog-template.csv", [CSV_HEAD.join(","), example.map(csvEsc).join(",")]);
}

export default function SahyogPage() {
  const admin = useAdminUser();
  const [statusFilter, setStatusFilter] = useState("");
  const [cases, setCases] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  const [showImport, setShowImport] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState(null); // { created, errors }

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    apiFetch(`/api/sahyog?${params}`)
      .then((d) => {
        setCases(d.cases || []);
        setTotal(d.totalDisbursed || 0);
      })
      .catch(() => setCases([]))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(load, [load]);

  async function create(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiFetch("/api/sahyog", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          alertNumber: Number(form.alertNumber),
          amountCollected: Number(form.amountCollected)
        })
      });
      setForm(BLANK);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message || "Could not save case");
    } finally {
      setSaving(false);
    }
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg(null);
    const reader = new FileReader();
    reader.onload = () => setImportRows(parseCsvRows(String(reader.result || "")));
    reader.readAsText(file);
    e.target.value = "";
  }

  async function submitImport() {
    setImporting(true);
    setImportMsg(null);
    try {
      const res = await apiFetch("/api/sahyog/bulk", {
        method: "POST",
        body: JSON.stringify({ rows: importRows })
      });
      setImportMsg({ created: res.created, errors: res.errors || [] });
      if (res.created > 0) {
        setImportRows([]);
        load();
      }
    } catch (err) {
      setImportMsg({ created: 0, errors: [{ row: "-", error: err.message || "Import failed" }] });
    } finally {
      setImporting(false);
    }
  }

  async function setStatus(id, status) {
    setBusyId(id);
    try {
      await apiFetch(`/api/sahyog/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this sahyog case?")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/sahyog/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const field = (key, label, props = {}) => (
    <label className="text-sm">
      <span className="mb-1 block font-medium text-ink/70">{label}</span>
      <input
        required={props.required}
        type={props.type || "text"}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
      />
    </label>
  );

  return (
    <div>
      <PageHeading title="Sahyog Cases" subtitle={`Total collected across all cases: ${fmtINR(total)}`}>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={downloadTemplate} className={btn("ghost")}>
            ⬇ Download CSV Template
          </button>
          <button
            onClick={() => {
              setShowImport((s) => !s);
              setShowForm(false);
            }}
            className={btn("ghost")}
          >
            {showImport ? "Close" : "⬆ Import CSV"}
          </button>
          <button
            onClick={() => {
              setShowForm((s) => !s);
              setShowImport(false);
            }}
            className={btn("primary")}
          >
            {showForm ? "Close" : "+ New case"}
          </button>
        </div>
      </PageHeading>

      {showImport && (
        <div className="mt-5 rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
          <p className="text-sm text-ink/60">
            Download the template above, fill it in Excel (one row per case), then upload it here — rows are
            previewed below before anything is saved. <code className="bg-navy/5 px-1">Alert Number</code> and{" "}
            <code className="bg-navy/5 px-1">Date</code> can be left blank (auto-filled).
          </p>
          <label className="mt-3 inline-block cursor-pointer text-sm font-semibold text-saffron underline">
            Choose CSV file
            <input type="file" accept=".csv,text/csv,text/plain" className="hidden" onChange={handleImportFile} />
          </label>

          {importRows.length > 0 && (
            <>
              <div className="mt-4 overflow-x-auto rounded-lg border border-ink/10">
                <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                  <thead className="bg-navy/5 text-ink/60">
                    <tr>
                      <th className="px-2 py-2 font-semibold">#</th>
                      {CSV_HEAD.map((h) => (
                        <th key={h} className="px-2 py-2 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {importRows.map((r, i) => (
                      <tr key={i} className={`border-t border-ink/10 ${i % 2 ? "bg-ink/[0.02]" : ""}`}>
                        <td className="px-2 py-1.5 text-ink/40">{i + 1}</td>
                        {CSV_COLS.map((c) => (
                          <td key={c} className="whitespace-nowrap px-2 py-1.5">{r[c] || "—"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <button onClick={submitImport} disabled={importing} className={btn("success")}>
                  {importing ? "Importing…" : `Import ${importRows.length} case${importRows.length === 1 ? "" : "s"}`}
                </button>
                <button type="button" onClick={() => setImportRows([])} className={btn("ghost")}>
                  Clear
                </button>
              </div>
            </>
          )}

          {importMsg && (
            <div className="mt-4 text-sm">
              <p className="font-semibold text-green">{importMsg.created} case(s) imported.</p>
              {importMsg.errors.length > 0 && (
                <ul className="mt-1.5 list-inside list-disc text-red-600">
                  {importMsg.errors.map((e, i) => (
                    <li key={i}>
                      Row {e.row}{e.memberName ? ` (${e.memberName})` : ""}: {e.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <form onSubmit={create} className="mt-5 grid gap-4 rounded-xl border border-ink/10 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
          {field("alertNumber", "Alert number", { required: true, type: "number" })}
          {field("memberName", "Member name", { required: true })}
          {field("membershipId", "Membership ID")}
          {field("district", "District", { required: true })}
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink/70">Category</span>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink/70">Reason</span>
            <select
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="w-full rounded-lg border border-ink/20 px-3 py-2 capitalize focus:border-saffron focus:outline-none"
            >
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          {field("amountCollected", "Amount collected (₹)", { required: true, type: "number" })}
          {field("beneficiaryName", "Beneficiary name")}
          {field("remarks", "Remarks")}
          <div className="flex items-end gap-3 sm:col-span-2 lg:col-span-3">
            <button type="submit" disabled={saving} className={btn("success")}>
              {saving ? "Saving…" : "Save case"}
            </button>
            {error && <span className="text-sm font-semibold text-red-600">{error}</span>}
          </div>
        </form>
      )}

      <Toolbar>
        <SelectField
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={["ongoing", "completed"]}
        />
      </Toolbar>

      {/* Mobile: cards — the sm+ table needs a horizontal scroll to reach
          Amount/Date/Status/Actions, which is easy to miss on a phone. */}
      <div className="mt-4 space-y-3 sm:hidden">
        {loading ? (
          <LeafLoader />
        ) : cases.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink/50">No sahyog cases.</p>
        ) : (
          cases.map((c) => (
            <div key={c._id} className="round-xl border border-ink/10 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-ink/40">Alert #{c.alertNumber}</p>
                  <p className="truncate font-bold text-ink">{c.memberName}</p>
                  <p className="font-mono text-xs text-ink/45">{c.membershipId || "—"}</p>
                </div>
                <Badge>{c.status}</Badge>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">District</p>
                  <p className="text-ink">{c.district}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Reason</p>
                  <p className="capitalize text-ink">{c.reason}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Amount</p>
                  <p className="font-semibold text-ink">{fmtINR(c.amountCollected)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Date</p>
                  <p className="text-ink">{fmtDate(c.date)}</p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  disabled={busyId === c._id}
                  onClick={() => setStatus(c._id, c.status === "ongoing" ? "completed" : "ongoing")}
                  className={btn("ghost") + " flex-1 !py-1.5 text-xs"}
                >
                  Mark {c.status === "ongoing" ? "completed" : "ongoing"}
                </button>
                {admin?.role === "super_admin" && (
                  <button
                    disabled={busyId === c._id}
                    onClick={() => remove(c._id)}
                    className={btn("danger") + " flex-1 !py-1.5 text-xs"}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="hidden sm:block">
        <TableShell
          head={
            <>
              <Th>Alert #</Th>
              <Th>Member</Th>
              <Th>District</Th>
              <Th>Reason</Th>
              <Th>Amount</Th>
              <Th>Date</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </>
          }
        >
          {loading ? (
            <EmptyRow colSpan={8}><LeafLoader /></EmptyRow>
          ) : cases.length === 0 ? (
            <EmptyRow colSpan={8}>No sahyog cases.</EmptyRow>
          ) : (
            cases.map((c) => (
              <tr key={c._id} className="hover:bg-navy/[0.02]">
                <Td className="font-mono text-xs">{c.alertNumber}</Td>
                <Td>
                  <div className="font-medium text-ink">{c.memberName}</div>
                  <div className="font-mono text-xs text-ink/45">{c.membershipId || "—"}</div>
                </Td>
                <Td>{c.district}</Td>
                <Td className="capitalize">{c.reason}</Td>
                <Td className="font-semibold">{fmtINR(c.amountCollected)}</Td>
                <Td className="text-xs text-ink/60">{fmtDate(c.date)}</Td>
                <Td>
                  <Badge>{c.status}</Badge>
                </Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-1.5">
                    <button
                      disabled={busyId === c._id}
                      onClick={() => setStatus(c._id, c.status === "ongoing" ? "completed" : "ongoing")}
                      className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                    >
                      Mark {c.status === "ongoing" ? "completed" : "ongoing"}
                    </button>
                    {admin?.role === "super_admin" && (
                      <button
                        disabled={busyId === c._id}
                        onClick={() => remove(c._id)}
                        className={btn("danger") + " !px-2.5 !py-1 text-xs"}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </Td>
              </tr>
            ))
          )}
        </TableShell>
      </div>
    </div>
  );
}
