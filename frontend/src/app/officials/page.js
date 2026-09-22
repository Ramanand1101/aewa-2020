"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/LanguageContext";
import { apiFetch, assetUrl } from "@/lib/api";
import CustomSelect from "@/components/CustomSelect";

export default function OfficialsPage() {
  const { t } = useLanguage();
  const [officials, setOfficials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [states, setStates] = useState([]);
  const [divisions, setDivisions] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [state, setState] = useState("");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");

  useEffect(() => {
    apiFetch("/api/locations/states")
      .then((d) => setStates(d.states || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!state) {
      setDivisions([]);
      setDivision("");
      return;
    }
    let active = true;
    apiFetch(`/api/locations/divisions?state=${encodeURIComponent(state)}`)
      .then((d) => {
        if (active) setDivisions(d.divisions || []);
      })
      .catch(() => {
        if (active) setDivisions([]);
      });
    return () => {
      active = false;
    };
  }, [state]);

  useEffect(() => {
    if (!state) {
      setDistricts([]);
      setDistrict("");
      return;
    }
    let active = true;
    const params = new URLSearchParams({ state });
    if (division) params.set("division", division);
    apiFetch(`/api/locations/districts?${params}`)
      .then((d) => {
        if (active) setDistricts(d.districts || []);
      })
      .catch(() => {
        if (active) setDistricts([]);
      });
    return () => {
      active = false;
    };
  }, [state, division]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (state) params.set("state", state);
    if (division) params.set("division", division);
    if (district) params.set("district", district);
    apiFetch(`/api/officials?${params}`)
      .then((d) => {
        if (active) setOfficials(d.officials || []);
      })
      .catch(() => {
        if (active) setOfficials([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [state, division, district]);

  const activeFilterCount = [state, division, district].filter(Boolean).length;

  function clearFilters() {
    setState("");
    setDivision("");
    setDistrict("");
  }

  return (
    <div className="section">
      <h1 className="text-3xl font-bold text-ink">{t("officials.title")}</h1>
      <p className="font-hi mt-3 text-ink/70">{t("officials.subtitle")}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr] lg:items-start">
        {/* Filters — left sidebar on desktop, stacked above results on mobile */}
        <aside className="round-xl border border-ink/10 bg-white p-5 shadow-sm lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <p className="font-bold text-ink">{t("officials.filters")}</p>
            {activeFilterCount > 0 && (
              <button type="button" onClick={clearFilters} className="text-xs font-semibold text-saffron underline">
                {t("officials.clearFilters")}
              </button>
            )}
          </div>

          <div className="mt-4 space-y-4">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">{t("officials.filterState")}</span>
              <CustomSelect
                options={states.map((s) => ({ value: s, label: s }))}
                value={state}
                onChange={(v) => {
                  setState(v);
                  setDivision("");
                  setDistrict("");
                }}
                placeholder="All"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">{t("officials.filterDivision")}</span>
              <CustomSelect
                options={divisions.map((d) => ({ value: d, label: d }))}
                value={division}
                onChange={(v) => {
                  setDivision(v);
                  setDistrict("");
                }}
                placeholder="All"
                disabled={!state}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink/70">{t("officials.filterDistrict")}</span>
              <CustomSelect
                options={districts.map((d) => ({ value: d._id, label: d.name }))}
                value={district}
                onChange={setDistrict}
                placeholder="All"
                disabled={!state}
              />
            </label>
          </div>
        </aside>

        {/* Results */}
        <div>
          {loading ? (
            <p className="text-sm text-ink/50">…</p>
          ) : officials.length === 0 ? (
            <p className="text-sm text-ink/50">{t("officials.empty")}</p>
          ) : (
            <>
              <p className="text-sm text-ink/55">
                {officials.length} {officials.length === 1 ? t("officials.resultSingular") : t("officials.resultPlural")}
              </p>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {officials.map((o) => (
                  <div key={o._id} className="round-xl border border-ink/10 bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-3">
                      {o.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={assetUrl(o.photoUrl)} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
                      ) : (
                        <div className="round-full flex h-16 w-16 shrink-0 items-center justify-center bg-navy/10 text-lg font-bold text-ink/40">
                          {o.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-bold text-ink">{o.name}</p>
                        <p className="truncate text-sm text-saffron">{o.designation}</p>
                        <p className="truncate text-xs text-ink/45">
                          {[o.district?.name, o.division, o.state].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {o.phone && (
                        <a
                          href={`tel:${o.phone}`}
                          className="round-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-saffron hover:text-saffron"
                        >
                          📞 {t("officials.call")}
                        </a>
                      )}
                      {(o.whatsapp || o.phone) && (
                        <a
                          href={`https://wa.me/${(o.whatsapp || o.phone).replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="round-full border border-green/40 bg-green/5 px-3 py-1.5 text-xs font-semibold text-green transition hover:bg-green/10"
                        >
                          {t("officials.whatsapp")}
                        </a>
                      )}
                      {o.email && (
                        <a
                          href={`mailto:${o.email}`}
                          className="round-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-saffron hover:text-saffron"
                        >
                          ✉️ {t("officials.email")}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
