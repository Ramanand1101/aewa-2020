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
          <EmptyRow colSpan={5}>Loading…</EmptyRow>
        ) : resp.messages.length === 0 ? (
          <EmptyRow colSpan={5}>No messages.</EmptyRow>
        ) : (
          resp.messages.map((m) => (
            <tr key={m._id} className="align-top hover:bg-navy/[0.02]">
              <Td>
                <div className="font-medium text-navy">{m.name}</div>
                <div className="text-xs text-navy/55">{m.phone}</div>
                {m.email && <div className="text-xs text-navy/55">{m.email}</div>}
                {m.district && <div className="text-xs text-navy/45">{m.district}</div>}
              </Td>
              <Td className="max-w-md text-navy/75">{m.message}</Td>
              <Td className="whitespace-nowrap text-xs text-navy/60">{fmtDateTime(m.createdAt)}</Td>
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

      <Pager page={resp.page || page} pages={resp.pages} onPage={setPage} />
    </div>
  );
}
