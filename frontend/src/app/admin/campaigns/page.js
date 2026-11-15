"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { imageFileToDataUrl } from "@/lib/imageFile";
import { Badge, PageHeading, btn } from "@/components/admin/ui";
import { useAdminUser } from "../layout";
import LeafLoader from "@/components/LeafLoader";

const BLANK = { title: "", description: "", targetAmount: "" };

// Shrunk to at most 1600px before upload (see lib/imageFile.js).
const fileToDataUrl = (file) => imageFileToDataUrl(file, 1600);

const fmtINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "");

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadDonationsCsv(campaign) {
  const rows = [["Membership ID", "Name", "HeadQuarter", "Company", "Post", "Mobile Number", "Amount", "Transaction ID", "Date"]];
  for (const d of campaign.donations || []) {
    rows.push([d.membershipId, d.donorName, d.headQuarter, d.companyName, d.designation, d.phone, d.amount, d.transactionId, fmtDate(d.date)]);
  }
  const csv = rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${campaign.title.replace(/[^a-z0-9]+/gi, "-")}-donations.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AdminCampaignsPage() {
  const admin = useAdminUser();
  const isSuper = admin?.role === "super_admin";
  const scopeLabel = admin?.role === "division_team" ? admin.division : admin?.role === "state_team" ? admin.state : null;
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(BLANK);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [openDistrictsId, setOpenDistrictsId] = useState(null);
  // when set, the form at the top edits this campaign instead of creating one
  const [editingId, setEditingId] = useState(null);
  const formRef = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch("/api/campaigns/admin/all")
      .then((d) => setCampaigns(d.campaigns || []))
      .catch(() => setCampaigns([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  function pickFile(e) {
    const f = e.target.files?.[0];
    setFile(f || null);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  function resetForm() {
    setForm(BLANK);
    setFile(null);
    setPreview(null);
    setEditingId(null);
    setError("");
    formRef.current?.reset();
  }

  // load a campaign into the form above and scroll up to it
  function startEdit(c) {
    setEditingId(c._id);
    setForm({
      title: c.title || "",
      description: c.description || "",
      targetAmount: c.targetAmount ? String(c.targetAmount) : ""
    });
    setFile(null);
    setPreview(c.imageUrl ? assetUrl(c.imageUrl) : null);
    setError("");
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      setError("Title and description are required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const fileDataUrl = file ? await fileToDataUrl(file) : undefined;
      if (editingId) {
        await apiFetch(`/api/campaigns/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: form.title,
            description: form.description,
            // "" clears the goal; the server turns it into "no fixed goal"
            targetAmount: form.targetAmount,
            fileDataUrl
          })
        });
      } else {
        await apiFetch("/api/campaigns", {
          method: "POST",
          body: JSON.stringify({
            title: form.title,
            description: form.description,
            targetAmount: form.targetAmount || undefined,
            fileDataUrl
          })
        });
      }
      resetForm();
      load();
    } catch (err) {
      setError(err.message || (editingId ? "Could not save changes" : "Could not create campaign"));
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(c) {
    setBusyId(c._id);
    try {
      await apiFetch(`/api/campaigns/${c._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: c.status === "active" ? "closed" : "active" })
      });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this campaign? Past donations toward it are kept on record.")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/campaigns/${id}`, { method: "DELETE" });
      if (editingId === id) resetForm();
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeading
        title="Campaigns"
        subtitle={
          isSuper
            ? "Create a donation drive — it shows on the home page and every member's dashboard with a Donate button."
            : `Donations toward each campaign from members posted in${scopeLabel ? ` ${scopeLabel}` : " your area"}.`
        }
      />

      {isSuper && (
      <form
        ref={formRef}
        onSubmit={submit}
        className={`mt-6 grid scroll-mt-24 gap-4 rounded-xl border bg-white p-5 shadow-sm sm:grid-cols-2 ${
          editingId ? "border-saffron ring-2 ring-saffron/30" : "border-ink/10"
        }`}
      >
        {editingId && (
          <p className="text-sm font-semibold text-saffron sm:col-span-2">
            Editing “{campaigns.find((c) => c._id === editingId)?.title || "campaign"}” — donations already made are not affected.
          </p>
        )}
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-ink/70">Title *</span>
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Flood Relief — Ayodhya Division"
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-ink/70">Description *</span>
          <textarea
            required
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What this donation drive is for, who it helps, etc."
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Target amount (₹) — optional</span>
          <input
            type="number"
            value={form.targetAmount}
            onChange={(e) => setForm({ ...form, targetAmount: e.target.value })}
            placeholder="Leave blank for no fixed goal"
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">
            {editingId ? "Replace cover image — optional" : "Cover image — optional"}
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={pickFile}
            className="block w-full text-sm text-ink/70 file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white"
          />
        </label>

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="preview" className="h-20 w-32 rounded-lg border border-ink/10 object-cover" />
          )}
          <button type="submit" disabled={saving} className={btn("success")}>
            {editingId ? (saving ? "Saving…" : "Save changes") : saving ? "Creating…" : "+ Create campaign"}
          </button>
          {editingId && (
            <button type="button" disabled={saving} onClick={resetForm} className={btn("ghost")}>
              Cancel
            </button>
          )}
          {error && <span className="text-sm font-semibold text-red-600">{error}</span>}
        </div>
      </form>
      )}

      <div className="mt-6 space-y-3">
        {loading ? (
          <LeafLoader />
        ) : campaigns.length === 0 ? (
          <p className="text-ink/45">No campaigns yet.</p>
        ) : (
          campaigns.map((c) => (
            <div key={c._id} className="round-xl border border-ink/10 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                {c.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={assetUrl(c.imageUrl)}
                    alt=""
                    className="h-24 w-full shrink-0 rounded-lg object-cover sm:h-16 sm:w-24"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-ink">{c.title}</p>
                    <Badge tone={c.status === "active" ? "green" : "slate"}>{c.status}</Badge>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-sm text-ink/60">{c.description}</p>
                  <p className="mt-1 text-xs font-semibold text-saffron">
                    {fmtINR(c.raisedAmount)} raised{c.targetAmount ? ` of ${fmtINR(c.targetAmount)} goal` : ""} ·{" "}
                    {c.donationCount ?? 0} donation{c.donationCount === 1 ? "" : "s"}
                    {!isSuper ? " in your area" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {c.donations?.length > 0 && (
                    <button
                      onClick={() => downloadDonationsCsv(c)}
                      className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}
                    >
                      ⬇ CSV
                    </button>
                  )}
                  {(c.byDistrict?.length > 0 || c.donations?.length > 0) && (
                    <button
                      onClick={() => setOpenDistrictsId(openDistrictsId === c._id ? null : c._id)}
                      className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}
                    >
                      {openDistrictsId === c._id ? "Hide" : "Details"}
                    </button>
                  )}
                  {isSuper && (
                    <>
                      <button
                        disabled={busyId === c._id}
                        onClick={() => startEdit(c)}
                        className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}
                      >
                        Edit
                      </button>
                      <button
                        disabled={busyId === c._id}
                        onClick={() => toggleStatus(c)}
                        className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}
                      >
                        {c.status === "active" ? "Close" : "Reopen"}
                      </button>
                      <button
                        disabled={busyId === c._id}
                        onClick={() => remove(c._id)}
                        className={btn("danger") + " !px-2.5 !py-1.5 text-xs"}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>

              {openDistrictsId === c._id && (
                <div className="mt-3 border-t border-ink/10 pt-3">
                  {c.byDistrict?.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                      {c.byDistrict.map((d) => (
                        <div key={d.district} className="round-lg bg-cream/70 px-3 py-2">
                          <p className="text-xs font-semibold text-ink">{d.district}</p>
                          <p className="text-xs text-ink/60">
                            {fmtINR(d.raised)} · {d.count} donation{d.count === 1 ? "" : "s"}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {c.donations?.length > 0 && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-ink/10 text-ink/50">
                            <th className="py-1.5 pr-3 font-semibold">Donor</th>
                            <th className="py-1.5 pr-3 font-semibold">Membership ID</th>
                            <th className="py-1.5 pr-3 font-semibold">District</th>
                            <th className="py-1.5 pr-3 font-semibold">Amount</th>
                            <th className="py-1.5 pr-3 font-semibold">Transaction ID</th>
                            <th className="py-1.5 pr-3 font-semibold">Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {c.donations.map((d) => (
                            <tr key={d.id} className="border-b border-ink/5">
                              <td className="py-1.5 pr-3 font-medium text-ink">{d.donorName}</td>
                              <td className="py-1.5 pr-3 text-ink/70">{d.membershipId}</td>
                              <td className="py-1.5 pr-3 text-ink/70">{d.district}</td>
                              <td className="py-1.5 pr-3 font-semibold text-saffron">{fmtINR(d.amount)}</td>
                              <td className="py-1.5 pr-3 text-ink/50">{d.transactionId || "—"}</td>
                              <td className="py-1.5 pr-3 text-ink/50">{fmtDate(d.date)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
