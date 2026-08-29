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
  const [selected, setSelected] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [newBlock, setNewBlock] = useState("");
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

  const loadBlocks = useCallback((districtId) => {
    apiFetch(`/api/locations/districts/${districtId}/blocks`)
      .then((d) => setBlocks(d.blocks || []))
      .catch(() => setBlocks([]));
  }, []);

  function selectDistrict(d) {
    setSelected(d);
    setNewBlock("");
    loadBlocks(d._id);
  }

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

  async function addBlock(e) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/api/locations/districts/${selected._id}/blocks`, {
        method: "POST",
        body: JSON.stringify({ name: newBlock })
      });
      setNewBlock("");
      loadBlocks(selected._id);
      loadDistricts();
    } catch (err) {
      setError(err.message || "Could not add block");
    } finally {
      setBusy(false);
    }
  }

  async function deleteBlock(id) {
    if (!window.confirm("Delete this block?")) return;
    setBusy(true);
    try {
      await apiFetch(`/api/locations/blocks/${id}`, { method: "DELETE" });
      loadBlocks(selected._id);
      loadDistricts();
    } catch (err) {
      alert(err.message || "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeading
        title="Locations"
        subtitle={canEdit ? "Manage districts and their blocks." : "Districts and blocks (read-only — state admin required to edit)."}
      />

      {error && <p className="mt-4 text-sm font-semibold text-red-600">{error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Districts */}
        <div>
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
                className="flex-1 rounded-lg border border-navy/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none"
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
                <Th>Blocks</Th>
                <Th className="text-right">.</Th>
              </>
            }
          >
            {loading ? (
              <EmptyRow colSpan={4}>Loading…</EmptyRow>
            ) : visibleDistricts.length === 0 ? (
              <EmptyRow colSpan={4}>No districts.</EmptyRow>
            ) : (
              visibleDistricts.map((d) => (
                <tr
                  key={d._id}
                  className={`cursor-pointer hover:bg-navy/[0.03] ${selected?._id === d._id ? "bg-navy/5" : ""}`}
                  onClick={() => selectDistrict(d)}
                >
                  <Td className="font-medium text-navy">{d.name}</Td>
                  <Td className="text-navy/60">{d.state}</Td>
                  <Td>{d.blockCount}</Td>
                  <Td className="text-right text-xs font-semibold text-saffron">View →</Td>
                </tr>
              ))
            )}
          </TableShell>
        </div>

        {/* Blocks of selected district */}
        <div>
          {!selected ? (
            <div className="rounded-xl border border-dashed border-navy/20 p-8 text-center text-sm text-navy/45">
              Select a district to see its blocks.
            </div>
          ) : (
            <>
              <p className="mb-3 text-sm font-bold text-navy">
                Blocks in <span className="text-saffron">{selected.name}</span>
              </p>
              {canEdit && (
                <form onSubmit={addBlock} className="mb-3 flex gap-2">
                  <input
                    required
                    value={newBlock}
                    onChange={(e) => setNewBlock(e.target.value)}
                    placeholder="New block name"
                    className="flex-1 rounded-lg border border-navy/20 px-3 py-2 text-sm focus:border-saffron focus:outline-none"
                  />
                  <button type="submit" disabled={busy} className={btn("primary")}>
                    Add
                  </button>
                </form>
              )}
              <TableShell
                head={
                  <>
                    <Th>Block</Th>
                    {canEdit && <Th className="text-right">Actions</Th>}
                  </>
                }
              >
                {blocks.length === 0 ? (
                  <EmptyRow colSpan={canEdit ? 2 : 1}>No blocks.</EmptyRow>
                ) : (
                  blocks.map((b) => (
                    <tr key={b._id} className="hover:bg-navy/[0.02]">
                      <Td className="text-navy">{b.name}</Td>
                      {canEdit && (
                        <Td className="text-right">
                          <button
                            disabled={busy}
                            onClick={() => deleteBlock(b._id)}
                            className={btn("danger") + " !px-2.5 !py-1 text-xs"}
                          >
                            Delete
                          </button>
                        </Td>
                      )}
                    </tr>
                  ))
                )}
              </TableShell>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
