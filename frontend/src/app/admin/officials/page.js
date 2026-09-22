"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, assetUrl } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";
import CustomSelect from "@/components/CustomSelect";

const BLANK = { name: "", designation: "", phone: "", whatsapp: "", email: "", state: "", division: "", districtId: "" };

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function AdminOfficialsPage() {
  const [officials, setOfficials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [states, setStates] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch("/api/officials")
      .then((d) => setOfficials(d.officials || []))
      .catch(() => setOfficials([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => setStates(d.states || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.state) {
      setDivisions([]);
      return;
    }
    let active = true;
    apiFetch(`/api/locations/divisions?state=${encodeURIComponent(form.state)}`)
      .then((d) => {
        if (active) setDivisions(d.divisions || []);
      })
      .catch(() => {
        if (active) setDivisions([]);
      });
    return () => {
      active = false;
    };
  }, [form.state]);

  useEffect(() => {
    if (!form.state) {
      setDistricts([]);
      return;
    }
    let active = true;
    const params = new URLSearchParams({ state: form.state });
    if (form.division) params.set("division", form.division);
    apiFetch(`/api/locations/districts?${params}`)
      .then((d) => {
        if (active) setDistricts(d.districts || []);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [form.state, form.division]);

  function pickFile(e) {
    const f = e.target.files?.[0];
    setFile(f || null);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  function startEdit(o) {
    setEditingId(o._id);
    setForm({
      name: o.name || "",
      designation: o.designation || "",
      phone: o.phone || "",
      whatsapp: o.whatsapp || "",
      email: o.email || "",
      state: o.state || "",
      division: o.division || "",
      districtId: o.district?._id || ""
    });
    setFile(null);
    setPreview(o.photoUrl ? assetUrl(o.photoUrl) : null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(BLANK);
    setFile(null);
    setPreview(null);
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.designation.trim() || !form.state) {
      setError("Name, designation and state are required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const fileDataUrl = file ? await fileToDataUrl(file) : undefined;
      const body = { ...form, fileDataUrl };
      if (editingId) {
        await apiFetch(`/api/officials/${editingId}`, { method: "PATCH", body: JSON.stringify(body) });
      } else {
        await apiFetch("/api/officials", { method: "POST", body: JSON.stringify(body) });
      }
      cancelEdit();
      load();
    } catch (err) {
      setError(err.message || "Could not save official");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this official?")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/officials/${id}`, { method: "DELETE" });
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
        title="Officials"
        subtitle="Office bearers shown on the public /officials page, filterable by state / division / district."
      />

      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-xl border border-ink/10 bg-white p-5 shadow-sm sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Name *</span>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Designation *</span>
          <input
            required
            value={form.designation}
            onChange={(e) => setForm({ ...form, designation: e.target.value })}
            placeholder="e.g. State President"
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Phone</span>
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">WhatsApp</span>
          <input
            value={form.whatsapp}
            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
            placeholder="Leave blank if same as phone"
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-ink/70">Email</span>
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>

        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">State *</span>
          <CustomSelect
            options={states.map((s) => ({ value: s, label: s }))}
            value={form.state}
            onChange={(v) => setForm({ ...form, state: v, division: "", districtId: "" })}
            placeholder="-- Select --"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">Division (optional)</span>
          <CustomSelect
            options={divisions.map((d) => ({ value: d, label: d }))}
            value={form.division}
            onChange={(v) => setForm({ ...form, division: v, districtId: "" })}
            placeholder="Whole state"
            disabled={!form.state}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-ink/70">District (optional)</span>
          <CustomSelect
            options={districts.map((d) => ({ value: d._id, label: d.name }))}
            value={form.districtId}
            onChange={(v) => setForm({ ...form, districtId: v })}
            placeholder="Whole division/state"
            disabled={!form.state}
          />
        </label>

        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-ink/70">Photo</span>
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
            <img src={preview} alt="preview" className="h-20 w-20 rounded-full border border-ink/10 object-cover" />
          )}
          <button type="submit" disabled={saving} className={btn("success")}>
            {saving ? "Saving…" : editingId ? "Save changes" : "+ Add official"}
          </button>
          {editingId && (
            <button type="button" onClick={cancelEdit} className={btn("ghost")}>
              Cancel
            </button>
          )}
          {error && <span className="text-sm font-semibold text-red-600">{error}</span>}
        </div>
      </form>

      <div className="mt-6 space-y-3">
        {loading ? (
          <p className="text-ink/55">Loading…</p>
        ) : officials.length === 0 ? (
          <p className="text-ink/45">No officials yet.</p>
        ) : (
          officials.map((o) => (
            <div key={o._id} className="round-xl flex flex-col gap-4 border border-ink/10 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
              {o.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetUrl(o.photoUrl)} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
              ) : (
                <div className="round-full flex h-16 w-16 shrink-0 items-center justify-center bg-navy/10 text-lg font-bold text-ink/40">
                  {o.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">{o.name}</p>
                <p className="text-sm text-ink/60">{o.designation}</p>
                <p className="mt-0.5 text-xs text-ink/45">
                  {[o.district?.name, o.division, o.state].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-0.5 text-xs text-ink/45">
                  {[o.phone, o.whatsapp && `WA: ${o.whatsapp}`, o.email].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button onClick={() => startEdit(o)} className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}>
                  Edit
                </button>
                <button
                  disabled={busyId === o._id}
                  onClick={() => remove(o._id)}
                  className={btn("danger") + " !px-2.5 !py-1.5 text-xs"}
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
