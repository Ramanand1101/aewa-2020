"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PageHeading, TableShell, Th, Td, EmptyRow, btn } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

const CATEGORIES = [
  { k: "A", label: "Category A" },
  { k: "B", label: "Category B" },
  { k: "C", label: "Category C" },
  { k: "D", label: "Category D" }
];

function AddRow({ category, onAdded }) {
  const [shortForm, setShortForm] = useState("");
  const [fullForm, setFullForm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!shortForm.trim()) return;
    setBusy(true);
    setError("");
    try {
      const d = await apiFetch("/api/designations", {
        method: "POST",
        body: JSON.stringify({ category, shortForm: shortForm.trim(), fullForm: fullForm.trim() })
      });
      onAdded(d.designation);
      setShortForm("");
      setFullForm("");
    } catch (err) {
      setError(err.message || "Could not add");
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <Td>
        <input
          value={shortForm}
          onChange={(e) => setShortForm(e.target.value)}
          placeholder="Short form (e.g. ASM)"
          className="w-full rounded-lg border border-ink/20 px-2.5 py-1.5 text-sm focus:border-saffron focus:outline-none"
        />
      </Td>
      <Td>
        <input
          value={fullForm}
          onChange={(e) => setFullForm(e.target.value)}
          placeholder="Full form (optional — defaults to short form)"
          className="w-full rounded-lg border border-ink/20 px-2.5 py-1.5 text-sm focus:border-saffron focus:outline-none"
        />
      </Td>
      <Td>
        <div className="flex items-center gap-2">
          <button onClick={submit} disabled={busy || !shortForm.trim()} className={btn("primary")}>
            {busy ? "Adding…" : "Add"}
          </button>
          {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
        </div>
      </Td>
    </tr>
  );
}

function Row({ designation, onSaved, onDeleted }) {
  const [editing, setEditing] = useState(false);
  const [shortForm, setShortForm] = useState(designation.shortForm);
  const [fullForm, setFullForm] = useState(designation.fullForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      const d = await apiFetch(`/api/designations/${designation.id}`, {
        method: "PATCH",
        body: JSON.stringify({ shortForm: shortForm.trim(), fullForm: fullForm.trim() })
      });
      onSaved(d.designation);
      setEditing(false);
    } catch (err) {
      setError(err.message || "Could not save");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${designation.shortForm}"? This can't be undone.`)) return;
    setBusy(true);
    try {
      await apiFetch(`/api/designations/${designation.id}`, { method: "DELETE" });
      onDeleted(designation.id);
    } catch (err) {
      setError(err.message || "Could not delete");
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <tr>
        <Td>
          <input
            value={shortForm}
            onChange={(e) => setShortForm(e.target.value)}
            className="w-full rounded-lg border border-saffron px-2.5 py-1.5 text-sm focus:outline-none"
          />
        </Td>
        <Td>
          <input
            value={fullForm}
            onChange={(e) => setFullForm(e.target.value)}
            className="w-full rounded-lg border border-saffron px-2.5 py-1.5 text-sm focus:outline-none"
          />
        </Td>
        <Td>
          <div className="flex items-center gap-2">
            <button onClick={save} disabled={busy || !shortForm.trim()} className={btn("success")}>
              {busy ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => {
                setEditing(false);
                setShortForm(designation.shortForm);
                setFullForm(designation.fullForm);
                setError("");
              }}
              className={btn("ghost")}
            >
              Cancel
            </button>
            {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
          </div>
        </Td>
      </tr>
    );
  }

  return (
    <tr>
      <Td className="font-medium text-ink">{designation.shortForm}</Td>
      <Td className="text-ink/70">{designation.fullForm}</Td>
      <Td>
        <div className="flex items-center gap-2">
          <button onClick={() => setEditing(true)} className={btn("ghost")}>
            Edit
          </button>
          <button onClick={remove} disabled={busy} className={btn("danger")}>
            Delete
          </button>
          {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
        </div>
      </Td>
    </tr>
  );
}

export default function DesignationsPage() {
  const [designations, setDesignations] = useState(null);
  const [tab, setTab] = useState("A");

  useEffect(() => {
    apiFetch("/api/designations")
      .then((d) => setDesignations(d.designations || []))
      .catch(() => setDesignations([]));
  }, []);

  if (designations === null) return <LeafLoader label="Loading designations…" />;

  const forTab = designations.filter((d) => d.category === tab);

  return (
    <div>
      <PageHeading
        title="Designations"
        subtitle="Job-title options the Register page's Designation field suggests — picking one auto-sets the applicant's membership category (A/B/C/D). The same list also powers the fee page's 'which posts are in this category' note."
      />

      <div className="mt-5 flex gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.k}
            onClick={() => setTab(c.k)}
            className={`round-full px-4 py-2 text-sm font-semibold transition ${
              tab === c.k ? "bg-navy text-white" : "border border-ink/15 text-ink/70 hover:bg-navy/5"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <TableShell
        head={
          <>
            <Th>Short Form</Th>
            <Th>Full Form</Th>
            <Th>Actions</Th>
          </>
        }
      >
        {forTab.length === 0 && <EmptyRow colSpan={3}>No designations in this category yet.</EmptyRow>}
        {forTab.map((d) => (
          <Row
            key={d.id}
            designation={d}
            onSaved={(updated) => setDesignations((prev) => prev.map((x) => (x.id === updated.id ? updated : x)))}
            onDeleted={(id) => setDesignations((prev) => prev.filter((x) => x.id !== id))}
          />
        ))}
        <AddRow category={tab} onAdded={(created) => setDesignations((prev) => [...prev, created])} />
      </TableShell>
    </div>
  );
}
