"use client";

import { Fragment, Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useAdminUser } from "../layout";
import CustomSelect from "@/components/CustomSelect";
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
import LeafLoader from "@/components/LeafLoader";
import { MemberDetail } from "@/components/admin/MemberDetail";

const STATUS_OPTS = ["pending", "active", "suspended"];
const TYPE_OPTS = ["A", "B", "C", "D"];
// district_team is retired in favour of division_team — kept in ROLE_LABEL
// only so any lingering old record still renders a sensible label.
const ROLE_OPTS = [
  { value: "member", label: "Member" },
  { value: "division_team", label: "Division Team" },
  { value: "state_team", label: "State Team" },
  { value: "super_admin", label: "Super Admin" }
];
const ROLE_LABEL = { district_team: "District Team", ...Object.fromEntries(ROLE_OPTS.map((o) => [o.value, o.label])) };
const DIVISION_NEW = "__new__";

export default function MembersPage() {
  return (
    <Suspense fallback={<LeafLoader />}>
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
    state: "",
    division: "",
    district: "",
    // ?q= — e.g. the "Open in admin panel" link in a new-registration email
    q: search.get("q") || ""
  });
  const [page, setPage] = useState(1);
  const [resp, setResp] = useState({ users: [], pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [districts, setDistricts] = useState([]);
  const [allDivisions, setAllDivisions] = useState([]);
  const [states, setStates] = useState([]);
  const [districtCounts, setDistrictCounts] = useState([]);
  const [openId, setOpenId] = useState(null);
  // Other (non-registration) payments for whichever member's row is open —
  // same lazy-per-expand fetch as the Users List page, see that file's
  // comment on why registration's own payment stays off this.
  const [otherPayments, setOtherPayments] = useState({});

  useEffect(() => {
    if (!openId || otherPayments[openId] !== undefined) return;
    apiFetch(`/api/payments/user/${openId}`)
      .then((d) => setOtherPayments((prev) => ({ ...prev, [openId]: (d.payments || []).filter((p) => p.purpose !== "registration") })))
      .catch(() => setOtherPayments((prev) => ({ ...prev, [openId]: [] })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  // Every division actually in use, across every state — no longer a
  // hardcoded UP-only list, so this works as more states come online.
  const loadDivisions = useCallback(() => {
    apiFetch("/api/locations/divisions")
      .then((d) => setAllDivisions(d.divisions || []))
      .catch(() => {});
  }, []);
  useEffect(loadDivisions, [loadDivisions]);

  // States are only shown to super_admin — every other role is already
  // scoped to one state (or narrower) on the backend.
  useEffect(() => {
    if (admin?.role !== "super_admin") return;
    apiFetch("/api/locations/states")
      .then((d) => setStates(d.states || []))
      .catch(() => {});
  }, [admin]);

  const divisionSelectOptions = [
    ...allDivisions.map((d) => ({ value: d, label: `${d} Division` })),
    { value: DIVISION_NEW, label: "+ Add new division…" }
  ];

  // Assigning a division that doesn't exist yet effectively creates it —
  // there's no separate "Division" table, just this string on District/User.
  function onDivisionSelect(id, value) {
    if (value === DIVISION_NEW) {
      const name = window.prompt("New division name:");
      if (!name || !name.trim()) return;
      const trimmed = name.trim();
      setAllDivisions((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed].sort((a, b) => a.localeCompare(b))));
      patch(id, { division: trimmed });
      return;
    }
    patch(id, { division: value });
  }

  // District filter is only useful above district level — a division_team
  // admin is already locked to their division's districts on the backend, so
  // only offer those in the dropdown too (state_team similarly, by state).
  useEffect(() => {
    if (!admin || admin.role === "district_team") return;
    const params = new URLSearchParams();
    if (admin.role === "state_team" && admin.state) params.set("state", admin.state);
    if (admin.role === "division_team" && admin.division) params.set("division", admin.division);
    const qs = params.toString() ? `?${params}` : "";
    apiFetch(`/api/locations/districts${qs}`)
      .then((d) => setDistricts(d.districts || []))
      .catch(() => {});
  }, [admin]);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    if (filters.status) params.set("status", filters.status);
    if (filters.userType) params.set("userType", filters.userType);
    if (filters.state) params.set("state", filters.state);
    if (filters.division) params.set("division", filters.division);
    if (filters.district) params.set("district", filters.district);
    if (filters.q) params.set("q", filters.q);
    apiFetch(`/api/users/admin/all?${params}`)
      .then(setResp)
      .catch(() => setResp({ users: [], pages: 1, total: 0 }))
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

  // Only worth showing once "District" is left on All and the filters still
  // cover more than one district (e.g. a division with several districts) —
  // otherwise it's just the same total again.
  useEffect(() => {
    if (filters.district) {
      setDistrictCounts([]);
      return;
    }
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.userType) params.set("userType", filters.userType);
    if (filters.state) params.set("state", filters.state);
    if (filters.division) params.set("division", filters.division);
    if (filters.q) params.set("q", filters.q);
    apiFetch(`/api/users/admin/district-counts?${params}`)
      .then((d) => setDistrictCounts(d.counts || []))
      .catch(() => setDistrictCounts([]));
  }, [filters.status, filters.userType, filters.state, filters.division, filters.district, filters.q]);

  function setFilter(key, value) {
    setPage(1);
    // Changing the state invalidates whatever division/district was picked;
    // changing the division invalidates whatever district was picked —
    // clear the narrower filters so they can't disagree with the wider one.
    setFilters((f) => ({
      ...f,
      [key]: value,
      ...(key === "state" ? { division: "", district: "" } : key === "division" ? { district: "" } : {})
    }));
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

  // Division dropdown narrows to the picked state's divisions, if any —
  // derived from the already-loaded districts rather than a new request.
  const divisionFilterOptions = filters.state
    ? [...new Set(districts.filter((d) => d.state === filters.state).map((d) => d.division).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      )
    : allDivisions;

  // District dropdown narrows to the picked state and/or division, if any.
  const districtOptions = districts.filter(
    (d) => (!filters.state || d.state === filters.state) && (!filters.division || d.division === filters.division)
  );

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
        {admin?.role === "super_admin" && (
          <SelectField
            label="State"
            value={filters.state}
            onChange={(v) => setFilter("state", v)}
            options={states}
          />
        )}
        {!["district_team", "division_team"].includes(admin?.role) && (
          <SelectField
            label="Division"
            value={filters.division}
            onChange={(v) => setFilter("division", v)}
            options={divisionFilterOptions}
          />
        )}
        {admin?.role !== "district_team" && (
          <SelectField
            label="District"
            value={filters.district}
            onChange={(v) => setFilter("district", v)}
            options={districtOptions.map((d) => ({ value: d._id, label: d.name }))}
          />
        )}
        <SearchField
          value={filters.q}
          onChange={(v) => setFilter("q", v)}
          placeholder="Name, ID, email, phone"
        />
      </Toolbar>

      {districtCounts.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {districtCounts.map((d) => (
            <span
              key={d.districtId}
              className="round-full border border-ink/10 bg-white px-3 py-1 text-xs font-semibold text-ink/70"
            >
              {d.name}: {d.count}
            </span>
          ))}
        </div>
      )}

      {/* Mobile: cards */}
      <div className="mt-4 space-y-3 sm:hidden">
        {loading ? (
          <LeafLoader />
        ) : resp.users.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink/50">No members found.</p>
        ) : (
          resp.users.map((u) => (
            <div key={u._id} className="round-xl border border-ink/10 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-ink/40">{u.membershipId}</p>
                  <p className="truncate font-bold text-ink">{u.name}</p>
                  <p className="text-xs text-ink/60">{u.email}</p>
                  <p className="text-xs text-ink/60">{u.phone}</p>
                </div>
                <Badge>{u.status}</Badge>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Category</p>
                  <p className="text-ink">{u.userType}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">District</p>
                  <p className="text-ink">{u.postingDistrict?.name || "—"}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ink/40">Joined</p>
                  <p className="text-ink">{fmtDate(u.joinedAt || u.createdAt)}</p>
                </div>
              </div>

              <div className="mt-3">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink/40">Role</p>
                {admin?.role === "super_admin" ? (
                  <div className="flex flex-col gap-1.5">
                    <CustomSelect
                      compact
                      value={u.role}
                      disabled={busyId === u._id || u._id === admin._id}
                      onChange={(role) => {
                        patch(u._id, role === "division_team" ? { role, division: u.division || allDivisions[0] || "" } : { role });
                      }}
                      options={ROLE_OPTS}
                    />
                    {u.role === "division_team" && (
                      <CustomSelect
                        compact
                        value={u.division || ""}
                        disabled={busyId === u._id}
                        onChange={(division) => onDivisionSelect(u._id, division)}
                        options={divisionSelectOptions}
                        triggerClassName="border-green/40 bg-green/5 font-semibold"
                      />
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-ink/60">
                    {ROLE_LABEL[u.role] || u.role}
                    {u.role === "division_team" && u.division ? ` · ${u.division}` : ""}
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {admin?.role === "super_admin" && u.status !== "active" && (
                  <button
                    disabled={busyId === u._id}
                    onClick={() => patch(u._id, { status: "active" })}
                    className={btn("success") + " !px-2.5 !py-1.5 text-xs"}
                  >
                    Approve
                  </button>
                )}
                {admin?.role === "super_admin" && u.status !== "suspended" && u._id !== admin?._id && (
                  <button
                    disabled={busyId === u._id}
                    onClick={() => patch(u._id, { status: "suspended" })}
                    className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}
                  >
                    Suspend
                  </button>
                )}
                {admin?.role === "super_admin" && u._id !== admin?._id && (
                  <button
                    disabled={busyId === u._id}
                    onClick={() => remove(u._id, u.name)}
                    className={btn("danger") + " !px-2.5 !py-1.5 text-xs"}
                  >
                    Delete
                  </button>
                )}
                <button
                  onClick={() => setOpenId(openId === u._id ? null : u._id)}
                  className={btn("ghost") + " !px-2.5 !py-1.5 text-xs"}
                >
                  {openId === u._id ? "Hide" : "View"}
                </button>
              </div>
              {openId === u._id && (
                <div className="mt-3 border-t border-ink/10 pt-3">
                  <MemberDetail u={u} otherPayments={otherPayments[u._id]} />
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* sm+ : table */}
      <div className="hidden sm:block">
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
            <EmptyRow colSpan={9}><LeafLoader /></EmptyRow>
          ) : resp.users.length === 0 ? (
            <EmptyRow colSpan={9}>No members found.</EmptyRow>
          ) : (
            resp.users.map((u) => (
              <Fragment key={u._id}>
              <tr className="hover:bg-navy/[0.02]">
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
                    <div className="flex w-36 flex-col gap-1">
                      <CustomSelect
                        compact
                        value={u.role}
                        disabled={busyId === u._id || u._id === admin._id}
                        onChange={(role) => {
                          // Default to the first division so scoping is never
                          // left blank — the dropdown below lets them fix it.
                          patch(u._id, role === "division_team" ? { role, division: u.division || allDivisions[0] || "" } : { role });
                        }}
                        options={ROLE_OPTS}
                      />
                      {u.role === "division_team" && (
                        <CustomSelect
                          compact
                          value={u.division || ""}
                          disabled={busyId === u._id}
                          onChange={(division) => onDivisionSelect(u._id, division)}
                          options={divisionSelectOptions}
                          triggerClassName="border-green/40 bg-green/5 font-semibold"
                        />
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-ink/60">
                      {ROLE_LABEL[u.role] || u.role}
                      {u.role === "division_team" && u.division ? ` · ${u.division}` : ""}
                    </span>
                  )}
                </Td>
                <Td>
                  <div className="flex gap-1.5">
                    {admin?.role === "super_admin" && u.status !== "active" && (
                      <button
                        disabled={busyId === u._id}
                        onClick={() => patch(u._id, { status: "active" })}
                        className={btn("success") + " !px-2.5 !py-1 text-xs"}
                      >
                        Approve
                      </button>
                    )}
                    {admin?.role === "super_admin" && u.status !== "suspended" && u._id !== admin?._id && (
                      <button
                        disabled={busyId === u._id}
                        onClick={() => patch(u._id, { status: "suspended" })}
                        className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                      >
                        Suspend
                      </button>
                    )}
                    {admin?.role === "super_admin" && u._id !== admin?._id && (
                      <button
                        disabled={busyId === u._id}
                        onClick={() => remove(u._id, u.name)}
                        className={btn("danger") + " !px-2.5 !py-1 text-xs"}
                      >
                        Delete
                      </button>
                    )}
                    <button
                      onClick={() => setOpenId(openId === u._id ? null : u._id)}
                      className={btn("ghost") + " !px-2.5 !py-1 text-xs"}
                    >
                      {openId === u._id ? "Hide" : "View"}
                    </button>
                  </div>
                </Td>
              </tr>
              {openId === u._id && (
                <tr className="bg-navy/[0.03]">
                  <td colSpan={9} className="px-4 py-5">
                    <MemberDetail u={u} otherPayments={otherPayments[u._id]} />
                  </td>
                </tr>
              )}
              </Fragment>
            ))
          )}
        </TableShell>
      </div>

      <Pager page={resp.page || page} pages={resp.pages} onPage={setPage} />
    </div>
  );
}
