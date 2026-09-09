"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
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
  fmtDate,
  btn
} from "@/components/admin/ui";

const STATUS_OPTS = ["pending", "active", "suspended"];
const TYPE_OPTS = ["A", "B", "C", "D"];
const ROLE_OPTS = [
  { value: "member", label: "Member" },
  { value: "district_team", label: "District Team" },
  { value: "division_team", label: "Division Team" },
  { value: "state_team", label: "State Team" },
  { value: "super_admin", label: "Super Admin" }
];
const ROLE_LABEL = Object.fromEntries(ROLE_OPTS.map((o) => [o.value, o.label]));

export default function MembersPage() {
  return (
    <Suspense fallback={<p className="text-ink/55">Loading…</p>}>
      <MembersInner />
    </Suspense>
  );
}

function MembersInner() {
  const admin = useAdminUser();
  const search = useSearchParams();
  const [filters, setFilters] = useState({
    status: search.get("status") || "",
    userType: "",
    district: "",
    q: ""
  });
  const [page, setPage] = useState(1);
  const [resp, setResp] = useState({ users: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [districts, setDistricts] = useState([]);

  // District filter is only useful above district level (a District Team admin
  // is already locked to one district on the backend).
  useEffect(() => {
    if (!admin || admin.role === "district_team") return;
    const qs = admin.role === "state_team" && admin.state ? `?state=${encodeURIComponent(admin.state)}` : "";
    apiFetch(`/api/locations/districts${qs}`)
      .then((d) => setDistricts(d.districts || []))
      .catch(() => {});
  }, [admin]);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (filters.status) params.set("status", filters.status);
    if (filters.userType) params.set("userType", filters.userType);
    if (filters.district) params.set("district", filters.district);
    if (filters.q) params.set("q", filters.q);
    apiFetch(`/api/users/admin/all?${params}`)
      .then(setResp)
      .catch(() => setResp({ users: [], pages: 1, total: 0 }))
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

  async function patch(id, body) {
    setBusyId(id);
    try {
      await apiFetch(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      load();
    } catch (err) {
      alert(err.message || "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id, name) {
    if (!window.confirm(`Permanently delete "${name}"? This cannot be undone.`)) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/users/${id}`, { method: "DELETE" });
      load();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeading title="Members" subtitle={`${resp.total} member${resp.total === 1 ? "" : "s"} match the current filters.`} />

      <Toolbar>
        <SelectField
          label="Status"
          value={filters.status}
          onChange={(v) => setFilter("status", v)}
          options={STATUS_OPTS}
        />
        <SelectField
          label="Category"
          value={filters.userType}
          onChange={(v) => setFilter("userType", v)}
          options={TYPE_OPTS}
        />
        {admin?.role !== "district_team" && (
          <SelectField
            label="District"
            value={filters.district}
            onChange={(v) => setFilter("district", v)}
            options={districts.map((d) => ({ value: d._id, label: d.name }))}
          />
        )}
        <SearchField
          value={filters.q}
          onChange={(v) => setFilter("q", v)}
          placeholder="Name, ID, email, phone"
        />
      </Toolbar>

      <TableShell
        head={
          <>
            <Th>Member ID</Th>
            <Th>Name</Th>
            <Th>Contact</Th>
            <Th>Category</Th>
            <Th>District</Th>
            <Th>Joined</Th>
            <Th>Status</Th>
            <Th>Role</Th>
            <Th>Actions</Th>
          </>
        }
      >
        {loading ? (
          <EmptyRow colSpan={9}>Loading…</EmptyRow>
        ) : resp.users.length === 0 ? (
          <EmptyRow colSpan={9}>No members found.</EmptyRow>
        ) : (
          resp.users.map((u) => (
            <tr key={u._id} className="hover:bg-navy/[0.02]">
              <Td className="font-mono text-xs">{u.membershipId}</Td>
              <Td className="font-medium text-ink">{u.name}</Td>
              <Td className="text-xs text-ink/60">
                <div>{u.email}</div>
                <div>{u.phone}</div>
              </Td>
              <Td>{u.userType}</Td>
              <Td>{u.postingDistrict?.name || "—"}</Td>
              <Td className="text-xs text-ink/60">{fmtDate(u.joinedAt || u.createdAt)}</Td>
              <Td>
                <Badge>{u.status}</Badge>
              </Td>
              <Td>
                {admin?.role === "super_admin" ? (
                  <select
                    value={u.role}
                    disabled={busyId === u._id || u._id === admin._id}
                    onChange={(e) => {
                      const role = e.target.value;
                      if (role === "division_team") {
                        const division = window.prompt(
                          "Division name this admin oversees (e.g. Ayodhya, Lucknow):",
                          u.division || ""
                        );
                        if (division === null) return;
                        patch(u._id, { role, division: division.trim() });
                      } else {
                        patch(u._id, { role });
                      }
                    }}
                    className="rounded-md border border-ink/20 bg-white px-2 py-1 text-xs capitalize focus:border-saffron focus:outline-none disabled:opacity-50"
                  >
                    {ROLE_OPTS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs text-ink/60">{ROLE_LABEL[u.role] || u.role}</span>
                )}
              </Td>
              <Td>
                <div className="flex gap-1.5">
                  {u.status !== "active" && (
                    <button
                      disabled={busyId === u._id}
                      onClick={() => patch(u._id, { status: "active" })}
                      className={btn("success") + " !px-2.5 !py-1 text-xs"}
                    >
                      Approve
                    </button>
                  )}
                  {u.status !== "suspended" && (
                    <button
                      disabled={busyId === u._id}
                      onClick={() => patch(u._id, { status: "suspended" })}
                      className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                    >
                      Suspend
                    </button>
                  )}
                  {admin?.role === "super_admin" && (
                    <button
                      disabled={busyId === u._id}
                      onClick={() => remove(u._id, u.name)}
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

      <Pager page={resp.page || page} pages={resp.pages} onPage={setPage} />
    </div>
  );
}
