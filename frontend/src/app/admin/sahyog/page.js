"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAdminUser } from "../layout";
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
      <span className="mb-1 block font-medium text-navy/70">{label}</span>
      <input
        required={props.required}
        type={props.type || "text"}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
      />
    </label>
  );

  return (
    <div>
      <PageHeading title="Sahyog Cases" subtitle={`Total collected across all cases: ${fmtINR(total)}`}>
        <button onClick={() => setShowForm((s) => !s)} className={btn("primary")}>
          {showForm ? "Close" : "+ New case"}
        </button>
      </PageHeading>

      {showForm && (
        <form onSubmit={create} className="mt-5 grid gap-4 rounded-xl border border-navy/10 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
          {field("alertNumber", "Alert number", { required: true, type: "number" })}
          {field("memberName", "Member name", { required: true })}
          {field("membershipId", "Membership ID")}
          {field("district", "District", { required: true })}
          <label className="text-sm">
            <span className="mb-1 block font-medium text-navy/70">Category</span>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-lg border border-navy/20 px-3 py-2 focus:border-saffron focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium text-navy/70">Reason</span>
            <select
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="w-full rounded-lg border border-navy/20 px-3 py-2 capitalize focus:border-saffron focus:outline-none"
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
          <EmptyRow colSpan={8}>Loading…</EmptyRow>
        ) : cases.length === 0 ? (
          <EmptyRow colSpan={8}>No sahyog cases.</EmptyRow>
        ) : (
          cases.map((c) => (
            <tr key={c._id} className="hover:bg-navy/[0.02]">
              <Td className="font-mono text-xs">{c.alertNumber}</Td>
              <Td>
                <div className="font-medium text-navy">{c.memberName}</div>
                <div className="font-mono text-xs text-navy/45">{c.membershipId || "—"}</div>
              </Td>
              <Td>{c.district}</Td>
              <Td className="capitalize">{c.reason}</Td>
              <Td className="font-semibold">{fmtINR(c.amountCollected)}</Td>
              <Td className="text-xs text-navy/60">{fmtDate(c.date)}</Td>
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
  );
}
