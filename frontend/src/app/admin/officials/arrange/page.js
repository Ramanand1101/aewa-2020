"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch, assetUrl } from "@/lib/api";
import { PageHeading, btn } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

const UNASSIGNED = "__unassigned__";

/**
 * Drag-and-drop board for the public Officials page's leadership rows:
 * reorder categories (drag a category's header), reorder officials within
 * a category, or drag an official into a different category / the
 * "Unassigned" pool. Plain HTML5 drag-and-drop (draggable + onDragOver/
 * onDrop) — no extra dependency for a single admin screen.
 */
export default function ArrangeOfficialsPage() {
  const [categories, setCategories] = useState([]); // [{id,name,order,officials:[...]}]
  const [unassigned, setUnassigned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [addOpenFor, setAddOpenFor] = useState(null); // categoryId (or UNASSIGNED) currently showing its add-official form
  const [addName, setAddName] = useState("");
  const [addDesignation, setAddDesignation] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(null); // { name, designation, phone, whatsapp, email }

  const dragOfficial = useRef(null); // { officialId, fromCategoryId }
  const dragCategoryId = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([apiFetch("/api/official-categories"), apiFetch("/api/officials")])
      .then(([catRes, allRes]) => {
        const cats = catRes.categories || [];
        const assignedIds = new Set(cats.flatMap((c) => c.officials.map((o) => o._id)));
        setCategories(cats);
        setUnassigned((allRes.officials || []).filter((o) => !assignedIds.has(o._id)));
      })
      .catch(() => {
        setCategories([]);
        setUnassigned([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  async function addCategory(e) {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (!name) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/official-categories", { method: "POST", body: JSON.stringify({ name }) });
      setNewCategoryName("");
      load();
    } catch (err) {
      setError(err.message || "Could not add category");
    } finally {
      setBusy(false);
    }
  }

  async function renameCategory(id, name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await apiFetch(`/api/official-categories/${id}`, { method: "PATCH", body: JSON.stringify({ name: trimmed }) });
      load();
    } catch (err) {
      alert(err.message || "Rename failed");
    }
  }

  async function deleteCategory(id, name) {
    if (!window.confirm(`Delete "${name}"? Officials in it become unassigned, not deleted.`)) return;
    try {
      await apiFetch(`/api/official-categories/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    }
  }

  async function saveCategoryOrder(newCats) {
    setCategories(newCats);
    try {
      await apiFetch("/api/official-categories/reorder/all", {
        method: "PATCH",
        body: JSON.stringify({ order: newCats.map((c) => c.id) })
      });
    } catch (err) {
      alert(err.message || "Reorder failed");
      load();
    }
  }

  async function addOfficial(e, columnId) {
    e.preventDefault();
    const name = addName.trim();
    const designation = addDesignation.trim();
    if (!name || !designation) return;
    setBusy(true);
    try {
      await apiFetch("/api/officials", {
        method: "POST",
        body: JSON.stringify({
          name,
          designation,
          state: "Uttar Pradesh",
          categoryId: columnId === UNASSIGNED ? undefined : columnId
        })
      });
      setAddName("");
      setAddDesignation("");
      setAddOpenFor(null);
      load();
    } catch (err) {
      alert(err.message || "Could not add official");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(o) {
    setEditingId(o._id);
    setEditForm({
      name: o.name || "",
      designation: o.designation || "",
      phone: o.phone || "",
      whatsapp: o.whatsapp || "",
      email: o.email || ""
    });
  }

  async function saveEdit(e, id) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch(`/api/officials/${id}`, { method: "PATCH", body: JSON.stringify(editForm) });
      setEditingId(null);
      setEditForm(null);
      load();
    } catch (err) {
      alert(err.message || "Could not save changes");
    } finally {
      setBusy(false);
    }
  }

  // Move an existing official (from wherever it currently is) into this
  // column, appended at the end — the "pick from everyone" alternative to
  // dragging, handy once a category has pushed the one you want far away.
  function selectExisting(officialId, toCategoryId) {
    if (!officialId) return;
    const fromCategoryId =
      categories.find((c) => c.officials.some((o) => o._id === officialId))?.id ?? UNASSIGNED;
    dragOfficial.current = { officialId, fromCategoryId };
    onOfficialDrop(toCategoryId, listFor(toCategoryId).length);
  }

  async function deleteOfficial(id, name) {
    if (!window.confirm(`Delete ${name}? This removes them completely, not just from this category.`)) return;
    try {
      await apiFetch(`/api/officials/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    }
  }

  async function saveOfficialOrder(categoryId, officials) {
    try {
      await apiFetch("/api/officials/reorder/category", {
        method: "PATCH",
        body: JSON.stringify({ categoryId: categoryId === UNASSIGNED ? null : categoryId, order: officials.map((o) => o._id) })
      });
    } catch (err) {
      alert(err.message || "Reorder failed");
      load();
    }
  }

  // ---- category drag (reorder the columns themselves) ----
  function onCategoryDragStart(id) {
    dragCategoryId.current = id;
  }
  function onCategoryDrop(targetId) {
    const fromId = dragCategoryId.current;
    dragCategoryId.current = null;
    if (!fromId || fromId === targetId) return;
    const next = [...categories];
    const fromIdx = next.findIndex((c) => c.id === fromId);
    const toIdx = next.findIndex((c) => c.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    saveCategoryOrder(next);
  }

  // ---- official drag (reorder within a column, or move across columns) ----
  function listFor(categoryId) {
    if (categoryId === UNASSIGNED) return unassigned;
    return categories.find((c) => c.id === categoryId)?.officials || [];
  }
  function setListFor(categoryId, list) {
    if (categoryId === UNASSIGNED) {
      setUnassigned(list);
      return;
    }
    setCategories((cats) => cats.map((c) => (c.id === categoryId ? { ...c, officials: list } : c)));
  }

  function onOfficialDragStart(officialId, fromCategoryId) {
    dragOfficial.current = { officialId, fromCategoryId };
  }

  function onOfficialDrop(toCategoryId, dropIndex) {
    const drag = dragOfficial.current;
    dragOfficial.current = null;
    if (!drag) return;
    const { officialId, fromCategoryId } = drag;

    const fromList = listFor(fromCategoryId);
    const official = fromList.find((o) => o._id === officialId);
    if (!official) return;

    const fromList2 = fromList.filter((o) => o._id !== officialId);
    const toListOriginal = fromCategoryId === toCategoryId ? fromList2 : listFor(toCategoryId);
    const toList = [...toListOriginal];
    const insertAt = dropIndex === null || dropIndex > toList.length ? toList.length : dropIndex;
    toList.splice(insertAt, 0, official);

    setListFor(fromCategoryId, fromList2);
    setListFor(toCategoryId, toList);

    saveOfficialOrder(toCategoryId, toList);
    if (fromCategoryId !== toCategoryId) saveOfficialOrder(fromCategoryId, fromList2);
  }

  if (loading) return <LeafLoader />;

  const columns = [...categories, { id: UNASSIGNED, name: "Unassigned", officials: unassigned }];
  const allOfficials = [
    ...categories.flatMap((c) => c.officials.map((o) => ({ ...o, categoryName: c.name }))),
    ...unassigned.map((o) => ({ ...o, categoryName: "Unassigned" }))
  ].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      <PageHeading
        title="Arrange Officials"
        subtitle="Drag a category header to reorder categories. Drag an official to reorder within a row or move it to a different category."
      >
        <Link href="/admin/officials" className={btn("ghost")}>
          ← Back to Officials
        </Link>
      </PageHeading>

      <form onSubmit={addCategory} className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-ink/10 bg-white p-4 shadow-sm">
        <label className="text-sm">
          <span className="mb-1 block font-medium text-ink/70">New category name</span>
          <input
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="e.g. Advisory Board"
            className="w-64 rounded-lg border border-ink/20 px-3 py-2 focus:border-saffron focus:outline-none"
          />
        </label>
        <button type="submit" disabled={busy} className={btn("success")}>
          + Add category
        </button>
        {error && <span className="text-sm font-semibold text-red-600">{error}</span>}
      </form>

      <div className="mt-6 flex gap-5 overflow-x-auto pb-4">
        {columns.map((col) => (
          <div
            key={col.id}
            className="round-xl w-72 shrink-0 border border-ink/10 bg-white shadow-sm"
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => onOfficialDrop(col.id, listFor(col.id).length)}
          >
            <div
              draggable={col.id !== UNASSIGNED}
              onDragStart={() => col.id !== UNASSIGNED && onCategoryDragStart(col.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.stopPropagation();
                if (col.id !== UNASSIGNED) onCategoryDrop(col.id);
              }}
              className={`flex items-center justify-between gap-2 border-b border-ink/10 bg-navy/[0.03] px-3 py-2.5 ${
                col.id !== UNASSIGNED ? "cursor-grab active:cursor-grabbing" : ""
              }`}
            >
              {col.id !== UNASSIGNED ? (
                <input
                  defaultValue={col.name}
                  onBlur={(e) => e.target.value !== col.name && renameCategory(col.id, e.target.value)}
                  className="min-w-0 flex-1 bg-transparent text-sm font-bold text-ink focus:outline-none"
                />
              ) : (
                <span className="text-sm font-bold text-ink/50">{col.name}</span>
              )}
              <span className="shrink-0 text-xs text-ink/40">{listFor(col.id).length}</span>
              {col.id !== UNASSIGNED && (
                <button
                  type="button"
                  onClick={() => deleteCategory(col.id, col.name)}
                  className="shrink-0 text-xs font-semibold text-red-600 hover:underline"
                >
                  Delete
                </button>
              )}
            </div>

            <div className="min-h-[80px] space-y-2 p-3">
              {listFor(col.id).length === 0 && <p className="py-4 text-center text-xs text-ink/40">Drop officials here</p>}
              {listFor(col.id).map((o, i) =>
                editingId === o._id ? (
                  <form
                    key={o._id}
                    onSubmit={(e) => saveEdit(e, o._id)}
                    className="space-y-1.5 rounded-lg border border-saffron/40 bg-saffron/5 p-2"
                  >
                    <input
                      autoFocus
                      value={editForm.name}
                      onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Name"
                      className="w-full rounded-md border border-ink/20 px-2 py-1 text-sm focus:border-saffron focus:outline-none"
                    />
                    <input
                      value={editForm.designation}
                      onChange={(e) => setEditForm((f) => ({ ...f, designation: e.target.value }))}
                      placeholder="Designation"
                      className="w-full rounded-md border border-ink/20 px-2 py-1 text-sm focus:border-saffron focus:outline-none"
                    />
                    <input
                      value={editForm.phone}
                      onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                      placeholder="Phone"
                      className="w-full rounded-md border border-ink/20 px-2 py-1 text-sm focus:border-saffron focus:outline-none"
                    />
                    <input
                      value={editForm.whatsapp}
                      onChange={(e) => setEditForm((f) => ({ ...f, whatsapp: e.target.value }))}
                      placeholder="WhatsApp (if different)"
                      className="w-full rounded-md border border-ink/20 px-2 py-1 text-sm focus:border-saffron focus:outline-none"
                    />
                    <input
                      value={editForm.email}
                      onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                      placeholder="Email"
                      className="w-full rounded-md border border-ink/20 px-2 py-1 text-sm focus:border-saffron focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button type="submit" disabled={busy} className={btn("success") + " !px-2.5 !py-1 text-xs"}>
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditForm(null);
                        }}
                        className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div
                    key={o._id}
                    draggable
                    onDragStart={() => onOfficialDragStart(o._id, col.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.stopPropagation();
                      onOfficialDrop(col.id, i);
                    }}
                    className="flex cursor-grab items-center gap-2.5 rounded-lg border border-ink/10 bg-cream/60 p-2 active:cursor-grabbing"
                  >
                    {o.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={assetUrl(o.photoUrl)} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-ink/40">
                        {o.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{o.name}</p>
                      <p className="truncate text-xs text-ink/50">{o.designation}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEdit(o)}
                      title="Edit"
                      className="shrink-0 px-1 text-xs font-bold text-ink/30 hover:text-saffron"
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOfficial(o._id, o.name)}
                      title="Delete"
                      className="shrink-0 px-1 text-sm font-bold text-ink/30 hover:text-red-600"
                    >
                      ×
                    </button>
                  </div>
                )
              )}

              <select
                value=""
                onChange={(e) => selectExisting(e.target.value, col.id)}
                className="w-full rounded-lg border border-ink/20 bg-white px-2 py-1.5 text-xs text-ink/60 focus:border-saffron focus:outline-none"
              >
                <option value="">↕ Move an existing official here…</option>
                {allOfficials
                  .filter((o) => !listFor(col.id).some((x) => x._id === o._id))
                  .map((o) => (
                    <option key={o._id} value={o._id}>
                      {o.name} ({o.categoryName})
                    </option>
                  ))}
              </select>

              {addOpenFor === col.id ? (
                <form onSubmit={(e) => addOfficial(e, col.id)} className="space-y-1.5 rounded-lg border border-dashed border-ink/20 p-2">
                  <input
                    autoFocus
                    value={addName}
                    onChange={(e) => setAddName(e.target.value)}
                    placeholder="Name"
                    className="w-full rounded-md border border-ink/20 px-2 py-1 text-sm focus:border-saffron focus:outline-none"
                  />
                  <input
                    value={addDesignation}
                    onChange={(e) => setAddDesignation(e.target.value)}
                    placeholder="Designation"
                    className="w-full rounded-md border border-ink/20 px-2 py-1 text-sm focus:border-saffron focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button type="submit" disabled={busy} className={btn("success") + " !px-2.5 !py-1 text-xs"}>
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddOpenFor(null);
                        setAddName("");
                        setAddDesignation("");
                      }}
                      className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddOpenFor(col.id)}
                  className="w-full rounded-lg border border-dashed border-ink/20 py-1.5 text-xs font-semibold text-ink/50 hover:border-saffron hover:text-saffron"
                >
                  + Add official
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
