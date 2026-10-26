"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";
import CustomSelect from "@/components/CustomSelect";
import TypeaheadInput from "@/components/TypeaheadInput";
import LeafLoader from "@/components/LeafLoader";

const BLANK = { name: "", designation: "", phone: "", whatsapp: "", email: "", state: "", division: "", districtId: "", categoryId: "" };

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// CSV import/export — same shape used elsewhere in admin (e.g. Sahyog).
// Photos can't travel in a CSV; those stay a per-official edit after import.
const CSV_COLS = ["name", "designation", "phone", "whatsapp", "email", "state", "division", "district"];
const CSV_HEAD = ["Name", "Designation", "Phone", "WhatsApp", "Email", "State", "Division", "District"];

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
  const HEAD = /^name$/i;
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
    "Ram Kumar", "District President", "9876543210", "", "ram@example.com",
    "Uttar Pradesh", "Ayodhya", "Ayodhya"
  ];
  downloadCsv("aewa-officials-template.csv", [CSV_HEAD.join(","), example.map(csvEsc).join(",")]);
}

export default function AdminOfficialsPage() {
  const [officials, setOfficials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [states, setStates] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [newDistrictName, setNewDistrictName] = useState("");
  const [addingDistrict, setAddingDistrict] = useState(false);
  const [districtError, setDistrictError] = useState("");

  const [search, setSearch] = useState("");

  const [showImport, setShowImport] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState(null); // { created, errors }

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
    apiFetch("/api/official-categories")
      .then((d) => setCategories(d.categories || []))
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
      districtId: o.district?._id || "",
      categoryId: o.categoryId || ""
    });
    setFile(null);
    setPreview(o.photoUrl ? assetUrl(o.photoUrl) : null);
    // The admin shell scrolls its own <main> (marked data-admin-scroll), not
    // the window or the root layout's <main> — window.scrollTo is a no-op
    // here since the outer shell is `fixed inset-0 overflow-hidden`.
    document.querySelector("[data-admin-scroll]")?.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Arriving from Arrange Officials' ✎ (/admin/officials?edit=<id>): open
  // that official in the form once the list has loaded, then drop the
  // param so a refresh doesn't reopen it.
  const [editParamHandled, setEditParamHandled] = useState(false);
  useEffect(() => {
    if (editParamHandled || loading) return;
    setEditParamHandled(true);
    const id = new URLSearchParams(window.location.search).get("edit");
    if (!id) return;
    const o = officials.find((x) => x._id === id);
    if (o) startEdit(o);
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, officials, editParamHandled]);

  function cancelEdit() {
    setEditingId(null);
    setForm(BLANK);
    setFile(null);
    setPreview(null);
    setError("");
  }

  // A category-tagged official doesn't get a typed-in location — "State
  // President" still picks a state (just no division/district), every
  // other category is a national role with no location fields shown at
  // all (the backend pins it to "All India" automatically).
  const selectedCategory = categories.find((c) => c.id === form.categoryId);
  const isStatePresident = selectedCategory?.name === "State President";
  const isNoLocationCategory = Boolean(form.categoryId) && !isStatePresident;

  async function submit(e) {
    e.preventDefault();
    const stateRequired = !isNoLocationCategory;
    if (!form.name.trim() || !form.designation.trim() || (stateRequired && !form.state)) {
      setError(stateRequired ? "Name, designation and state are required." : "Name and designation are required.");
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
      const res = await apiFetch("/api/officials/bulk", {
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

  const q = search.trim().toLowerCase();
  const filteredOfficials = q
    ? officials.filter((o) =>
        [o.name, o.designation, o.state, o.division, o.district?.name, o.phone, o.email]
          .filter(Boolean)
          .some((f) => f.toLowerCase().includes(q))
      )
    : officials;

  async function addDistrict() {
    const name = newDistrictName.trim();
    if (!name) return;
    setAddingDistrict(true);
    setDistrictError("");
    try {
      const res = await apiFetch("/api/locations/districts", {
        method: "POST",
        body: JSON.stringify({ name, state: form.state, division: form.division || undefined })
      });
      setDistricts((prev) => [...prev, res.district].sort((a, b) => a.name.localeCompare(b.name)));
      setForm((f) => ({ ...f, districtId: res.district._id }));
      setNewDistrictName("");
    } catch (err) {
      setDistrictError(err.message || "Could not add district");
    } finally {
      setAddingDistrict(false);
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
      >
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/officials/arrange" className={btn("primary")}>
            ⇅ Arrange Categories
          </Link>
          <button type="button" onClick={downloadTemplate} className={btn("ghost")}>
            ⬇ Download CSV Template
          </button>
          <button onClick={() => setShowImport((s) => !s)} className={btn("ghost")}>
            {showImport ? "Close" : "⬆ Import CSV"}
          </button>
        </div>
      </PageHeading>

      {showImport && (
        <div className="mt-5 rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
          <p className="text-sm text-ink/60">
            Download the template above, fill it in Excel (one row per official), then upload it here — rows are
            previewed below before anything is saved. <code className="bg-navy/5 px-1">Division</code> and{" "}
            <code className="bg-navy/5 px-1">District</code> are optional; photos can&apos;t be imported via CSV —
            add those per official afterward using Edit.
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
                  {importing ? "Importing…" : `Import ${importRows.length} official${importRows.length === 1 ? "" : "s"}`}
                </button>
                <button type="button" onClick={() => setImportRows([])} className={btn("ghost")}>
                  Clear
                </button>
              </div>
            </>
          )}

          {importMsg && (
            <div className="mt-4 text-sm">
              <p className="font-semibold text-green">{importMsg.created} official(s) imported.</p>
              {importMsg.errors.length > 0 && (
                <ul className="mt-1.5 list-inside list-disc text-red-600">
                  {importMsg.errors.map((e, i) => (
                    <li key={i}>
                      Row {e.row}{e.name ? ` (${e.name})` : ""}: {e.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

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

        <label className="text-sm sm:col-span-2">
          <span className="mb-1 block font-medium text-ink/70">Category (optional)</span>
          <CustomSelect
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            value={form.categoryId}
            onChange={(v) => setForm({ ...form, categoryId: v, state: "", division: "", districtId: "" })}
            placeholder="None — a regular location-based official"
          />
          {form.categoryId && (
            <p className="mt-1 text-xs text-ink/45">
              {isStatePresident
                ? "State President picks a state, but no division/district."
                : "National-level — no state/division/district; shown only in this category's row."}
            </p>
          )}
        </label>

        {!isNoLocationCategory && (
          <label className="text-sm">
            <span className="mb-1 block font-medium text-ink/70">State *</span>
            <TypeaheadInput
              options={states}
              value={form.state}
              onChange={(v) => setForm({ ...form, state: v, division: "", districtId: "" })}
              placeholder="Type or pick a state…"
              otherLabel="Other — type a new state"
            />
            <p className="mt-1 text-xs text-ink/45">Not listed? Just type the new state name.</p>
          </label>
        )}
        {!isNoLocationCategory && !isStatePresident && (
          <>
            <label className="text-sm">
              <span className="mb-1 block font-medium text-ink/70">Division (optional)</span>
              <TypeaheadInput
                options={divisions}
                value={form.division}
                onChange={(v) => setForm({ ...form, division: v, districtId: "" })}
                placeholder={form.state ? "Type or pick a division…" : "Pick a state first"}
                disabled={!form.state}
                otherLabel={form.state ? "Other — type a new division" : undefined}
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
              {form.state && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    value={newDistrictName}
                    onChange={(e) => setNewDistrictName(e.target.value)}
                    placeholder="New district name…"
                    className="input flex-1"
                  />
                  <button
                    type="button"
                    onClick={addDistrict}
                    disabled={addingDistrict || !newDistrictName.trim()}
                    className={btn("ghost") + " !px-3 !py-1.5 text-xs"}
                  >
                    {addingDistrict ? "Adding…" : "+ Add district"}
                  </button>
                </div>
              )}
              {districtError && <p className="mt-1 text-xs font-semibold text-red-600">{districtError}</p>}
            </label>
          </>
        )}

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

      <label className="mt-6 block text-sm">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, designation, state…"
          className="w-full rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
        />
      </label>

      <div className="mt-4 space-y-3">
        {loading ? (
          <LeafLoader />
        ) : officials.length === 0 ? (
          <p className="text-ink/45">No officials yet.</p>
        ) : filteredOfficials.length === 0 ? (
          <p className="text-ink/45">No officials match &quot;{search}&quot;.</p>
        ) : (
          filteredOfficials.map((o) => (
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
