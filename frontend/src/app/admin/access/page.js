"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAdminUser } from "../layout";
import { PageHeading, btn } from "@/components/admin/ui";

const FEATURES = [
  { key: "members", label: "Members" },
  { key: "users-list", label: "Users List" },
  { key: "sahyog", label: "Sahyog Cases" },
  { key: "sahyog-list", label: "Sahyog List" },
  { key: "kanyadan", label: "Kanyadan" },
  { key: "messages", label: "Messages" },
  { key: "gallery", label: "Gallery" },
  { key: "payments", label: "Payments" },
  { key: "newsletter", label: "Newsletter" },
  { key: "locations", label: "Locations" }
];

const ROLE_LABEL = { district_team: "District Team", division_team: "Division Team", state_team: "State Team" };

export default function AccessControlPage() {
  const admin = useAdminUser();
  const [admins, setAdmins] = useState(null);
  const [draft, setDraft] = useState({}); // id -> Set of keys
  const [savingId, setSavingId] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    apiFetch("/api/users/admin/team")
      .then((d) => {
        setAdmins(d.admins || []);
        const map = {};
        (d.admins || []).forEach((a) => {
          map[a._id] = new Set(a.permissions || []);
        });
        setDraft(map);
      })
      .catch(() => setAdmins([]));
  }, []);

  if (admin?.role !== "super_admin") {
    return <p className="text-sm font-semibold text-red-600">Only a Super Admin can manage access.</p>;
  }
  if (!admins) return <p className="text-ink/55">Loading team…</p>;

  function toggle(id, key) {
    setDraft((d) => {
      const next = new Set(d[id]);
      next.has(key) ? next.delete(key) : next.add(key);
      return { ...d, [id]: next };
    });
  }

  function setAll(id, on) {
    setDraft((d) => ({ ...d, [id]: new Set(on ? FEATURES.map((f) => f.key) : []) }));
  }

  async function save(id) {
    setSavingId(id);
    setMsg("");
    try {
      const permissions = [...(draft[id] || [])];
      const d = await apiFetch(`/api/users/${id}/permissions`, {
        method: "PATCH",
        body: JSON.stringify({ permissions })
      });
      setAdmins((list) => list.map((a) => (a._id === id ? { ...a, permissions: d.user.permissions } : a)));
      setDraft((prev) => ({ ...prev, [id]: new Set(d.user.permissions) }));
      setMsg("Saved.");
    } catch (e) {
      setMsg(e.message || "Save failed");
    } finally {
      setSavingId(null);
    }
  }

  const dirty = (a) => {
    const cur = new Set(a.permissions || []);
    const d = draft[a._id] || new Set();
    if (cur.size !== d.size) return true;
    for (const k of d) if (!cur.has(k)) return true;
    return false;
  };

  return (
    <div>
      <PageHeading
        title="Access Control"
        subtitle="Choose which sections each Division / State Team admin can manage. Super Admins always have full access."
      />

      {admins.length === 0 ? (
        <p className="mt-6 text-ink/45">No Division/State Team admins yet. Set a member's role to “Division Team” or “State Team” from the Members page first.</p>
      ) : (
        <div className="mt-6 space-y-6">
          {admins.map((a) => (
            <div key={a._id} className="border border-ink/10 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-ink">{a.name}</p>
                  <p className="text-xs text-ink/55">
                    {ROLE_LABEL[a.role] || a.role}
                    {a.role === "division_team" && a.division
                      ? ` · ${a.division} Division`
                      : a.postingDistrict?.name
                      ? ` · ${a.postingDistrict.name}`
                      : a.state
                      ? ` · ${a.state}`
                      : ""}{" · "}{a.email}
                  </p>
                </div>
                <div className="flex gap-2 text-xs">
                  <button onClick={() => setAll(a._id, true)} className="font-semibold text-saffron underline">
                    Select all
                  </button>
                  <button onClick={() => setAll(a._id, false)} className="font-semibold text-ink/50 underline">
                    Clear
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {FEATURES.map((f) => {
                  const on = draft[a._id]?.has(f.key);
                  return (
                    <label
                      key={f.key}
                      className={`flex cursor-pointer items-center gap-2 border px-3 py-2 text-sm ${
                        on ? "border-green bg-green/5 font-semibold text-ink" : "border-ink/15 text-ink/70"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={!!on}
                        onChange={() => toggle(a._id, f.key)}
                        className="accent-green"
                      />
                      {f.label}
                    </label>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center gap-3">
                <button
                  onClick={() => save(a._id)}
                  disabled={savingId === a._id || !dirty(a)}
                  className={btn("success")}
                >
                  {savingId === a._id ? "Saving…" : dirty(a) ? "Save changes" : "Saved"}
                </button>
                {savingId === null && msg && <span className="text-xs font-semibold text-ink/60">{msg}</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
