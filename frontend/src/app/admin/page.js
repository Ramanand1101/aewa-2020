"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { Badge, StatCard, fmtDate, fmtDateTime, fmtINR, PageHeading } from "@/components/admin/ui";

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    apiFetch("/api/stats/admin/overview")
      .then(setData)
      .catch((err) => setError(err.message || "Failed to load overview"));
  }, []);

  if (error) return <p className="text-sm font-semibold text-red-600">{error}</p>;
  if (!data) return <p className="text-navy/55">Loading overview…</p>;

  return (
    <div>
      <PageHeading title="Overview" subtitle="Snapshot of AEWA membership, sahyog and support activity." />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active members" value={data.members.active} tone="green" />
        <StatCard label="Pending review" value={data.members.pending} tone="saffron" hint="Awaiting approval" />
        <StatCard label="Suspended" value={data.members.suspended} tone="red" />
        <StatCard label="Total members" value={data.members.total} />
        <StatCard label="Sahyog ongoing" value={data.sahyog.ongoing} tone="saffron" />
        <StatCard label="Sahyog completed" value={data.sahyog.completed} tone="green" />
        <StatCard label="Total disbursed" value={fmtINR(data.sahyog.totalAmount)} tone="navy" />
        <StatCard label="New messages" value={data.messages.new} tone="sky" hint={`${data.messages.total} total`} />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
          <p className="text-sm font-bold text-navy">Members by category</p>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {["A", "B", "C", "D"].map((k) => (
              <div key={k} className="rounded-lg bg-navy/5 py-3">
                <p className="text-lg font-extrabold text-navy">{data.members.byType[k] ?? 0}</p>
                <p className="text-xs text-navy/50">Category {k}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
          <p className="text-sm font-bold text-navy">Kanyadan applications</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.keys(data.kanyadan).length === 0 && (
              <span className="text-sm text-navy/45">No applications yet.</span>
            )}
            {Object.entries(data.kanyadan).map(([status, count]) => (
              <span key={status} className="flex items-center gap-1.5 rounded-lg bg-navy/5 px-3 py-1.5 text-sm">
                <Badge>{status}</Badge>
                <span className="font-bold text-navy">{count}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-navy">Latest pending members</p>
            <Link href="/admin/members?status=pending" className="text-xs font-semibold text-saffron">
              View all →
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-navy/10 text-sm">
            {data.recentMembers.length === 0 && <li className="py-3 text-navy/45">None pending.</li>}
            {data.recentMembers.map((m) => (
              <li key={m._id} className="flex items-center justify-between py-2.5">
                <span>
                  <span className="font-semibold text-navy">{m.name}</span>
                  <span className="ml-2 font-mono text-xs text-navy/45">{m.membershipId}</span>
                </span>
                <span className="text-xs text-navy/50">{m.postingDistrict?.name || fmtDate(m.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-navy/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-navy">Recent messages</p>
            <Link href="/admin/messages" className="text-xs font-semibold text-saffron">
              View all →
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-navy/10 text-sm">
            {data.recentMessages.length === 0 && <li className="py-3 text-navy/45">No messages.</li>}
            {data.recentMessages.map((m) => (
              <li key={m._id} className="py-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-navy">{m.name}</span>
                  <Badge>{m.status}</Badge>
                </div>
                <p className="mt-0.5 line-clamp-1 text-navy/55">{m.message}</p>
                <p className="text-xs text-navy/40">{fmtDateTime(m.createdAt)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
