"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  TableShell,
  Th,
  Td,
  EmptyRow,
  Pager,
  Toolbar,
  SearchField,
  PageHeading,
  fmtDate,
  btn
} from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

export default function NewsletterPage() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [resp, setResp] = useState({ subscribers: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "50" });
    if (q) params.set("q", q);
    apiFetch(`/api/newsletter?${params}`)
      .then(setResp)
      .catch(() => setResp({ subscribers: [], pages: 1, total: 0 }))
      .finally(() => setLoading(false));
  }, [page, q]);

  useEffect(() => {
    const id = setTimeout(load, q ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, q]);

  async function remove(id) {
    if (!window.confirm("Remove this subscriber?")) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/newsletter/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  function exportCsv() {
    const rows = [["Name", "Email", "Subscribed"], ...resp.subscribers.map((s) => [s.name || "", s.email, fmtDate(s.createdAt)])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `newsletter-subscribers-page-${resp.page || page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <PageHeading title="Newsletter Subscribers" subtitle={`${resp.total} subscriber${resp.total === 1 ? "" : "s"} total.`}>
        <button onClick={exportCsv} disabled={resp.subscribers.length === 0} className={btn("ghost")}>
          Export CSV (this page)
        </button>
      </PageHeading>

      <Toolbar>
        <SearchField value={q} onChange={(v) => { setPage(1); setQ(v); }} placeholder="Name or email" />
      </Toolbar>

      {/* Mobile: cards */}
      <div className="mt-4 space-y-3 sm:hidden">
        {loading ? (
          <LeafLoader />
        ) : resp.subscribers.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink/50">No subscribers.</p>
        ) : (
          resp.subscribers.map((s) => (
            <div key={s._id} className="round-xl flex items-center justify-between gap-3 border border-ink/10 bg-white p-4 shadow-sm">
              <div className="min-w-0">
                <p className="truncate font-bold text-ink">{s.name || "—"}</p>
                <p className="truncate text-sm text-ink/70">{s.email}</p>
                <p className="mt-0.5 text-xs text-ink/50">{fmtDate(s.createdAt)}</p>
              </div>
              <button
                disabled={busyId === s._id}
                onClick={() => remove(s._id)}
                className={btn("danger") + " shrink-0 !px-2.5 !py-1.5 text-xs"}
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>

      {/* sm+ : table */}
      <div className="hidden sm:block">
        <TableShell
          head={
            <>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Subscribed</Th>
              <Th className="text-right">Actions</Th>
            </>
          }
        >
          {loading ? (
            <EmptyRow colSpan={4}><LeafLoader /></EmptyRow>
          ) : resp.subscribers.length === 0 ? (
            <EmptyRow colSpan={4}>No subscribers.</EmptyRow>
          ) : (
            resp.subscribers.map((s) => (
              <tr key={s._id} className="hover:bg-navy/[0.02]">
                <Td className="font-medium text-ink">{s.name || "—"}</Td>
                <Td>{s.email}</Td>
                <Td className="text-xs text-ink/60">{fmtDate(s.createdAt)}</Td>
                <Td className="text-right">
                  <button disabled={busyId === s._id} onClick={() => remove(s._id)} className={btn("danger") + " !px-2.5 !py-1 text-xs"}>
                    Remove
                  </button>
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
