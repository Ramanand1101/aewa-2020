"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAdminUser } from "../layout";
import { TableShell, Th, Td, EmptyRow, PageHeading, SelectField, btn } from "@/components/admin/ui";
import CustomSelect from "@/components/CustomSelect";
import LeafLoader from "@/components/LeafLoader";

const DIVISION_NEW = "__new__";

export default function LocationsPage() {
  const admin = useAdminUser();
  const canEdit = admin?.role === "super_admin";
  const [districts, setDistricts] = useState([]);
  const [states, setStates] = useState([]);
  const [stateFilter, setStateFilter] = useState("Uttar Pradesh");
  const [divisions, setDivisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newDistrict, setNewDistrict] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadDistricts = useCallback(() => {
    setLoading(true);
    apiFetch("/api/locations/admin/districts")
      .then((d) => setDistricts(d.districts || []))
      .catch(() => setDistricts([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(loadDistricts, [loadDistricts]);

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => setStates(d.states || []))
      .catch(() => {});
  }, []);

  // Divisions in use — scoped to the state being viewed (or every state, for
  // "All States"). No hardcoded list: whatever's actually on a district here
  // shows up, and typing a new one below adds it on the spot.
  const loadDivisions = useCallback(() => {
    const qs = stateFilter ? `?state=${encodeURIComponent(stateFilter)}` : "";
    apiFetch(`/api/locations/divisions${qs}`)
      .then((d) => setDivisions(d.divisions || []))
      .catch(() => setDivisions([]));
  }, [stateFilter]);

  useEffect(loadDivisions, [loadDivisions]);

  const divisionOptions = [
    { value: "", label: "— none —" },
    ...divisions.map((d) => ({ value: d, label: d })),
    { value: DIVISION_NEW, label: "+ Add new division…" }
  ];

  async function updateDivision(districtId, value) {
    let division = value;
    if (value === DIVISION_NEW) {
      const name = window.prompt("New division name:");
      if (!name || !name.trim()) return;
      division = name.trim();
    }
    try {
      await apiFetch(`/api/locations/districts/${districtId}`, {
        method: "PATCH",
        body: JSON.stringify({ division })
      });
      setDivisions((prev) => (division && !prev.includes(division) ? [...prev, division].sort((a, b) => a.localeCompare(b)) : prev));
      loadDistricts();
    } catch (err) {
      setError(err.message || "Could not update division");
    }
  }

  const visibleDistricts = stateFilter ? districts.filter((d) => d.state === stateFilter) : districts;

  async function addDistrict(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/locations/districts", {
        method: "POST",
        body: JSON.stringify({ name: newDistrict, state: stateFilter || "Uttar Pradesh" })
      });
      setNewDistrict("");
      loadDistricts();
    } catch (err) {
      setError(err.message || "Could not add district");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeading
        title="Locations"
        subtitle={canEdit ? "Manage districts." : "Districts (read-only — super admin required to edit)."}
      />

      {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

      <div className="mt-6 max-w-xl">
        <div className="mb-3">
          <SelectField
            label="State"
            value={stateFilter}
            onChange={setStateFilter}
            options={states}
            allLabel="All States"
          />
        </div>
        {canEdit && (
          <form onSubmit={addDistrict} className="mb-3 flex gap-2">
            <input
              required
              value={newDistrict}
              onChange={(e) => setNewDistrict(e.target.value)}
              placeholder={`New district name${stateFilter ? ` (${stateFilter})` : ""}`}
              className="flex-1 rounded-lg border border-ink/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none"
            />
            <button type="submit" disabled={busy} className={btn("primary")}>
              Add
            </button>
          </form>
        )}
        {/* Mobile: cards */}
        <div className="space-y-3 sm:hidden">
          {loading ? (
            <LeafLoader />
          ) : visibleDistricts.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink/50">No districts.</p>
          ) : (
            visibleDistricts.map((d) => (
              <div key={d._id} className="round-xl border border-ink/10 bg-white p-4 shadow-sm">
                <p className="font-bold text-ink">{d.name}</p>
                <p className="text-sm text-ink/60">{d.state}</p>
                <div className="mt-2">
                  {canEdit ? (
                    <CustomSelect
                      compact
                      options={divisionOptions}
                      value={d.division || ""}
                      onChange={(v) => updateDivision(d._id, v)}
                      placeholder="— none —"
                    />
                  ) : (
                    <span className="text-xs text-ink/60">{d.division || "—"}</span>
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
                <Th>District</Th>
                <Th>State</Th>
                <Th>Division</Th>
              </>
            }
          >
            {loading ? (
              <EmptyRow colSpan={3}><LeafLoader /></EmptyRow>
            ) : visibleDistricts.length === 0 ? (
              <EmptyRow colSpan={3}>No districts.</EmptyRow>
            ) : (
              visibleDistricts.map((d) => (
                <tr key={d._id}>
                  <Td className="font-medium text-ink">{d.name}</Td>
                  <Td className="text-ink/60">{d.state}</Td>
                  <Td>
                    {canEdit ? (
                      <div className="w-44">
                        <CustomSelect
                          compact
                          options={divisionOptions}
                          value={d.division || ""}
                          onChange={(v) => updateDivision(d._id, v)}
                          placeholder="— none —"
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-ink/60">{d.division || "—"}</span>
                    )}
                  </Td>
                </tr>
              ))
            )}
          </TableShell>
        </div>
      </div>
    </div>
  );
}
