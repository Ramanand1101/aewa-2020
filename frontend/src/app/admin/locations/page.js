"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAdminUser } from "../layout";
import { TableShell, Th, Td, EmptyRow, PageHeading, SelectField, btn } from "@/components/admin/ui";

export default function LocationsPage() {
  const admin = useAdminUser();
  const canEdit = admin?.role === "super_admin";
  const [districts, setDistricts] = useState([]);
  const [states, setStates] = useState([]);
  const [stateFilter, setStateFilter] = useState("Uttar Pradesh");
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
            <EmptyRow colSpan={3}>Loading…</EmptyRow>
          ) : visibleDistricts.length === 0 ? (
            <EmptyRow colSpan={3}>No districts.</EmptyRow>
          ) : (
            visibleDistricts.map((d) => (
              <tr key={d._id}>
                <Td className="font-medium text-ink">{d.name}</Td>
                <Td className="text-ink/60">{d.state}</Td>
                <Td>
                  {canEdit ? (
                    <button
                      onClick={async () => {
                        const division = window.prompt(`Division for ${d.name}:`, d.division || "");
                        if (division === null) return;
                        try {
                          await apiFetch(`/api/locations/districts/${d._id}`, {
                            method: "PATCH",
                            body: JSON.stringify({ division: division.trim() })
                          });
                          loadDistricts();
                        } catch (err) {
                          setError(err.message || "Could not update division");
                        }
                      }}
                      className="text-xs font-semibold text-saffron underline"
                    >
                      {d.division || "Set division"}
                    </button>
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
  );
}
