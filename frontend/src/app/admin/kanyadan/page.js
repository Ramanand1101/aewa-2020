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
          <EmptyRow colSpan={7}>Loading…</EmptyRow>
        ) : entries.length === 0 ? (
          <EmptyRow colSpan={7}>No applications.</EmptyRow>
        ) : (
          entries.map((k) => (
            <tr key={k._id} className="hover:bg-navy/[0.02]">
              <Td>
                <div className="font-medium text-navy">{k.applicantName}</div>
                <div className="font-mono text-xs text-navy/45">{k.membershipId}</div>
              </Td>
              <Td>{k.daughterName}</Td>
              <Td>{k.district}</Td>
              <Td className="text-xs text-navy/60">{fmtDate(k.marriageDate)}</Td>
              <Td>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    value={amountDraft[k._id] ?? k.amountSanctioned ?? ""}
                    onChange={(e) => setAmountDraft({ ...amountDraft, [k._id]: e.target.value })}
                    className="w-24 rounded-md border border-navy/20 px-2 py-1 text-xs focus:border-saffron focus:outline-none"
                  />
                  <button
                    disabled={busyId === k._id}
                    onClick={() => patch(k._id, { amountSanctioned: Number(amountDraft[k._id] ?? k.amountSanctioned ?? 0) })}
                    className={btn("ghost") + " !px-2 !py-1 text-xs"}
                  >
                    Save
                  </button>
                </div>
                <div className="mt-0.5 text-xs text-navy/45">{fmtINR(k.amountSanctioned)}</div>
              </Td>
              <Td>
                <select
                  value={k.status}
                  disabled={busyId === k._id}
                  onChange={(e) => patch(k._id, { status: e.target.value })}
                  className="rounded-md border border-navy/20 bg-white px-2 py-1 text-xs capitalize focus:border-saffron focus:outline-none disabled:opacity-50"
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
                  {admin?.role === "state_admin" && (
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
  );
}
