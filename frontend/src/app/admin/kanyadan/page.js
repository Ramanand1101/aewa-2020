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

const STATUSES = ["applied", "under_review", "approved", "disbursed", "rejected"];

export default function KanyadanPage() {
  const admin = useAdminUser();
  const [statusFilter, setStatusFilter] = useState("");
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [amountDraft, setAmountDraft] = useState({});

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    apiFetch(`/api/kanyadan?${params}`)
      .then((d) => setEntries(d.entries || []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(load, [load]);

  async function patch(id, body) {
    setBusyId(id);
    try {
      await apiFetch(`/api/kanyadan/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this Kanyadan application?")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/kanyadan/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeading title="Kanyadan Applications" subtitle="Review and progress daughters'-wedding support applications." />

      <Toolbar>
        <SelectField label="Status" value={statusFilter} onChange={setStatusFilter} options={STATUSES} />
      </Toolbar>

      {/* Mobile: cards */}
      <div className="mt-4 space-y-3 sm:hidden">
        {loading ? (
          <LeafLoader />
        ) : entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink/50">No applications.</p>
        ) : (
          entries.map((k) => (
            <div key={k._id} className="round-xl border border-ink/10 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink">{k.applicantName}</p>
                  <p className="font-mono text-xs text-ink/45">{k.membershipId}</p>
                </div>
                <Badge>{k.status}</Badge>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Daughter</p>
                  <p className="text-ink">{k.daughterName}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">District</p>
                  <p className="text-ink">{k.district}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Marriage date</p>
                  <p className="text-ink">{fmtDate(k.marriageDate)}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Sanctioned</p>
                  <p className="font-semibold text-ink">{fmtINR(k.amountSanctioned)}</p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-1.5">
                <input
                  type="number"
                  value={amountDraft[k._id] ?? k.amountSanctioned ?? ""}
                  onChange={(e) => setAmountDraft({ ...amountDraft, [k._id]: e.target.value })}
                  className="w-full rounded-md border border-ink/20 px-2 py-1.5 text-sm focus:border-saffron focus:outline-none"
                />
                <button
                  disabled={busyId === k._id}
                  onClick={() => patch(k._id, { amountSanctioned: Number(amountDraft[k._id] ?? k.amountSanctioned ?? 0) })}
                  className={btn("ghost") + " shrink-0 !px-3 !py-1.5 text-xs"}
                >
                  Save
                </button>
              </div>

              <div className="mt-2 flex items-center gap-2">
                <select
                  value={k.status}
                  disabled={busyId === k._id}
                  onChange={(e) => patch(k._id, { status: e.target.value })}
                  className="flex-1 rounded-md border border-ink/20 bg-white px-2 py-1.5 text-sm capitalize focus:border-saffron focus:outline-none disabled:opacity-50"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
                {admin?.role === "super_admin" && (
                  <button
                    disabled={busyId === k._id}
                    onClick={() => remove(k._id)}
                    className={btn("danger") + " shrink-0 !px-3 !py-1.5 text-xs"}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* sm+ : table */}
      <div className="hidden sm:block">
        <TableShell
          head={
            <>
              <Th>Applicant</Th>
              <Th>Daughter</Th>
              <Th>District</Th>
              <Th>Marriage date</Th>
              <Th>Sanctioned</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </>
          }
        >
          {loading ? (
            <EmptyRow colSpan={7}><LeafLoader /></EmptyRow>
          ) : entries.length === 0 ? (
            <EmptyRow colSpan={7}>No applications.</EmptyRow>
          ) : (
            entries.map((k) => (
              <tr key={k._id} className="hover:bg-navy/[0.02]">
                <Td>
                  <div className="font-medium text-ink">{k.applicantName}</div>
                  <div className="font-mono text-xs text-ink/45">{k.membershipId}</div>
                </Td>
                <Td>{k.daughterName}</Td>
                <Td>{k.district}</Td>
                <Td className="text-xs text-ink/60">{fmtDate(k.marriageDate)}</Td>
                <Td>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={amountDraft[k._id] ?? k.amountSanctioned ?? ""}
                      onChange={(e) => setAmountDraft({ ...amountDraft, [k._id]: e.target.value })}
                      className="w-24 rounded-md border border-ink/20 px-2 py-1 text-xs focus:border-saffron focus:outline-none"
                    />
                    <button
                      disabled={busyId === k._id}
                      onClick={() => patch(k._id, { amountSanctioned: Number(amountDraft[k._id] ?? k.amountSanctioned ?? 0) })}
                      className={btn("ghost") + " !px-2 !py-1 text-xs"}
                    >
                      Save
                    </button>
                  </div>
                  <div className="mt-0.5 text-xs text-ink/45">{fmtINR(k.amountSanctioned)}</div>
                </Td>
                <Td>
                  <select
                    value={k.status}
                    disabled={busyId === k._id}
                    onChange={(e) => patch(k._id, { status: e.target.value })}
                    className="rounded-md border border-ink/20 bg-white px-2 py-1 text-xs capitalize focus:border-saffron focus:outline-none disabled:opacity-50"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </Td>
                <Td className="text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <Badge>{k.status}</Badge>
                    {admin?.role === "super_admin" && (
                      <button
                        disabled={busyId === k._id}
                        onClick={() => remove(k._id)}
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
