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
  Pager,
  Toolbar,
  SelectField,
  SearchField,
  PageHeading,
  fmtDateTime,
  btn
} from "@/components/admin/ui";

const STATUSES = ["new", "read", "resolved"];

export default function MessagesPage() {
  const admin = useAdminUser();
  const [filters, setFilters] = useState({ status: "", q: "" });
  const [page, setPage] = useState(1);
  const [resp, setResp] = useState({ messages: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (filters.status) params.set("status", filters.status);
    if (filters.q) params.set("q", filters.q);
    apiFetch(`/api/contact?${params}`)
      .then(setResp)
      .catch(() => setResp({ messages: [], pages: 1, total: 0 }))
      .finally(() => setLoading(false));
  }, [page, filters]);

  useEffect(() => {
    // Show the loader the instant a filter/page changes, not just once the
    // (possibly debounced) fetch actually starts — otherwise the previous
    // filter's stale rows stay on screen for up to 300ms with no loader.
    setLoading(true);
    const id = setTimeout(load, filters.q ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, filters.q]);

  function setFilter(key, value) {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  }

  async function patch(id, status) {
    setBusyId(id);
    try {
      await apiFetch(`/api/contact/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    if (!window.confirm("Delete this message?")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/contact/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeading title="Contact Messages" subtitle={`${resp.total} message${resp.total === 1 ? "" : "s"} match the current filters.`} />

      <Toolbar>
        <SelectField label="Status" value={filters.status} onChange={(v) => setFilter("status", v)} options={STATUSES} />
        <SearchField value={filters.q} onChange={(v) => setFilter("q", v)} placeholder="Name, phone, text" />
      </Toolbar>

      {/* Mobile: cards */}
      <div className="mt-4 space-y-3 sm:hidden">
        {loading ? (
          <LeafLoader />
        ) : resp.messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink/50">No messages.</p>
        ) : (
          resp.messages.map((m) => (
            <div key={m._id} className="round-xl border border-ink/10 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink">{m.name}</p>
                  <p className="text-xs text-ink/55">{m.phone}</p>
                  {m.email && <p className="text-xs text-ink/55">{m.email}</p>}
                  {(m.district || m.state) && (
                    <p className="text-xs text-ink/45">{[m.district, m.state].filter(Boolean).join(", ")}</p>
                  )}
                </div>
                <Badge>{m.status}</Badge>
              </div>
              <p className="mt-3 text-sm text-ink/75">{m.message}</p>
              <p className="mt-2 text-xs text-ink/60">{fmtDateTime(m.createdAt)}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.status !== "read" && (
                  <button disabled={busyId === m._id} onClick={() => patch(m._id, "read")} className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}>
                    Mark read
                  </button>
                )}
                {m.status !== "resolved" && (
                  <button disabled={busyId === m._id} onClick={() => patch(m._id, "resolved")} className={btn("success") + " !px-2.5 !py-1.5 text-xs"}>
                    Resolve
                  </button>
                )}
                {admin?.role === "super_admin" && (
                  <button disabled={busyId === m._id} onClick={() => remove(m._id)} className={btn("danger") + " !px-2.5 !py-1.5 text-xs"}>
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
              <Th>From</Th>
              <Th>Message</Th>
              <Th>Received</Th>
              <Th>Status</Th>
              <Th className="text-right">Actions</Th>
            </>
          }
        >
          {loading ? (
            <EmptyRow colSpan={5}><LeafLoader /></EmptyRow>
          ) : resp.messages.length === 0 ? (
            <EmptyRow colSpan={5}>No messages.</EmptyRow>
          ) : (
            resp.messages.map((m) => (
              <tr key={m._id} className="align-top hover:bg-navy/[0.02]">
                <Td>
                  <div className="font-medium text-ink">{m.name}</div>
                  <div className="text-xs text-ink/55">{m.phone}</div>
                  {m.email && <div className="text-xs text-ink/55">{m.email}</div>}
                  {(m.district || m.state) && (
                    <div className="text-xs text-ink/45">{[m.district, m.state].filter(Boolean).join(", ")}</div>
                  )}
                </Td>
                <Td className="max-w-md text-ink/75">{m.message}</Td>
                <Td className="whitespace-nowrap text-xs text-ink/60">{fmtDateTime(m.createdAt)}</Td>
                <Td>
                  <Badge>{m.status}</Badge>
                </Td>
                <Td className="text-right">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {m.status !== "read" && (
                      <button disabled={busyId === m._id} onClick={() => patch(m._id, "read")} className={btn("ghost") + " !px-2.5 !py-1 text-xs"}>
                        Mark read
                      </button>
                    )}
                    {m.status !== "resolved" && (
                      <button disabled={busyId === m._id} onClick={() => patch(m._id, "resolved")} className={btn("success") + " !px-2.5 !py-1 text-xs"}>
                        Resolve
                      </button>
                    )}
                    {admin?.role === "super_admin" && (
                      <button disabled={busyId === m._id} onClick={() => remove(m._id)} className={btn("danger") + " !px-2.5 !py-1 text-xs"}>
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

      <Pager page={resp.page || page} pages={resp.pages} onPage={setPage} />
    </div>
  );
}
