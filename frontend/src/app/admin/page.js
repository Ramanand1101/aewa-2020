"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { Badge, StatCard, StatIcon, fmtDate, fmtDateTime, fmtINR, PageHeading } from "@/components/admin/ui";
import LeafLoader from "@/components/LeafLoader";

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/api/stats/admin/overview")
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load overview"));
  }, []);

  if (error) return <p className="text-sm font-semibold text-red-600">{error}</p>;
  if (!data) return <LeafLoader label="Loading overview…" />;

  const scopeLabel = data.scope
    ? data.scope.division
      ? `${data.scope.division} Division · ${data.scope.districtCount} districts`
      : data.scope.state
      ? `${data.scope.state} · ${data.scope.districtCount} districts`
      : null
    : null;

  return (
    <div>
      <PageHeading
        title="Overview"
        subtitle={scopeLabel ? `Your area: ${scopeLabel}` : "Snapshot of AEWA membership, sahyog and support activity."}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active members" value={data.members.active} tone="green" icon={StatIcon.users} />
        <StatCard label="Pending review" value={data.members.pending} tone="saffron" hint="Awaiting approval" icon={StatIcon.clock} />
        <StatCard label="Suspended" value={data.members.suspended} tone="red" icon={StatIcon.alert} />
        <StatCard label="Total members" value={data.members.total} icon={StatIcon.users} />
        <StatCard label="Sahyog ongoing" value={data.sahyog.ongoing} tone="saffron" icon={StatIcon.heart} />
        <StatCard label="Sahyog completed" value={data.sahyog.completed} tone="green" icon={StatIcon.check} />
        <StatCard label="Total disbursed" value={fmtINR(data.sahyog.totalAmount)} tone="navy" icon={StatIcon.rupee} />
        <StatCard label="New messages" value={data.messages.new} tone="sky" hint={`${data.messages.total} total`} icon={StatIcon.message} />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
          <p className="text-sm font-bold text-ink">Members by category</p>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {["A", "B", "C", "D"].map((k) => (
              <div key={k} className="rounded-lg bg-navy/5 py-3">
                <p className="text-lg font-extrabold text-ink">{data.members.byType[k] ?? 0}</p>
                <p className="text-xs text-ink/50">Category {k}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
          <p className="text-sm font-bold text-ink">Kanyadan applications</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.keys(data.kanyadan).length === 0 && (
              <span className="text-sm text-ink/45">No applications yet.</span>
            )}
            {Object.entries(data.kanyadan).map(([status, count]) => (
              <span key={status} className="flex items-center gap-1.5 rounded-lg bg-navy/5 px-3 py-1.5 text-sm">
                <Badge>{status}</Badge>
                <span className="font-bold text-ink">{count}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {data.byDistrict?.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
          <p className="text-sm font-bold text-ink">Members by district</p>
          <table className="mt-3 w-full min-w-[420px] text-left text-sm">
            <thead className="text-ink/50">
              <tr>
                <th className="py-1.5 font-semibold">District</th>
                <th className="py-1.5 text-right font-semibold">Active</th>
                <th className="py-1.5 text-right font-semibold">Pending</th>
                <th className="py-1.5 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.byDistrict.map((r) => (
                <tr key={r.district} className="border-t border-ink/10">
                  <td className="py-1.5 font-medium text-ink">{r.district}</td>
                  <td className="py-1.5 text-right text-green">{r.active}</td>
                  <td className="py-1.5 text-right text-saffron">{r.pending}</td>
                  <td className="py-1.5 text-right font-bold text-ink">{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-ink">Latest pending members</p>
            <Link href="/admin/members?status=pending" className="text-xs font-semibold text-saffron">
              View all →
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-ink/10 text-sm">
            {data.recentMembers.length === 0 && <li className="py-3 text-ink/45">None pending.</li>}
            {data.recentMembers.map((m) => (
              <li key={m._id} className="flex items-center justify-between py-2.5">
                <span>
                  <span className="font-semibold text-ink">{m.name}</span>
                  <span className="ml-2 font-mono text-xs text-ink/45">{m.membershipId}</span>
                </span>
                <span className="text-xs text-ink/50">{m.postingDistrict?.name || fmtDate(m.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-ink">Recent messages</p>
            <Link href="/admin/messages" className="text-xs font-semibold text-saffron">
              View all →
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-ink/10 text-sm">
            {data.recentMessages.length === 0 && <li className="py-3 text-ink/45">No messages.</li>}
            {data.recentMessages.map((m) => (
              <li key={m._id} className="py-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{m.name}</span>
                  <Badge>{m.status}</Badge>
                </div>
                <p className="mt-0.5 line-clamp-1 text-ink/55">{m.message}</p>
                <p className="text-xs text-ink/40">{fmtDateTime(m.createdAt)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
