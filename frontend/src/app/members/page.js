"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

const CAT = {
  A: { hi: "सरकारी / संविदा", en: "Govt / Contract" },
  B: { hi: "निजी", en: "Private" },
  C: { hi: "प्रोफेशनल", en: "Professional" },
  D: { hi: "अन्य", en: "Others" }
};

const fmtDate = (d) => {
  if (!d) return "—";
  const x = new Date(d);
  return isNaN(x) ? "—" : x.toLocaleDateString("en-GB").replace(/\//g, "-");
};

export default function MembersListPage() {
  const { t, lang } = useLanguage();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ users: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: "25" });
    if (query) params.set("q", query);
    apiFetch(`/api/users?${params}`)
      .then((d) => setData({ users: d.users || [], total: d.total || 0, pages: d.pages || 1 }))
      .catch(() => setData({ users: [], total: 0, pages: 1 }))
      .finally(() => setLoading(false));
  }, [query, page]);

  useEffect(load, [load]);

  function search(e) {
    e.preventDefault();
    setPage(1);
    setQuery(input.trim());
  }

  return (
    <div className="section">
      <h1 className="text-3xl font-bold text-navy">{t("userList.title")}</h1>
      <p className="font-hi mt-3 max-w-2xl text-navy/70">{t("userList.subtitle")}</p>

      <form onSubmit={search} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("userList.searchPlaceholder")}
          className="round-lg flex-1 border border-navy/20 px-4 py-3 focus:border-saffron focus:outline-none"
        />
        <button type="submit" className="round-lg bg-navy px-8 py-3 text-sm font-semibold text-white transition hover:brightness-110">
          {t("userList.searchBtn")}
        </button>
        {query && (
          <button
            type="button"
            onClick={() => { setInput(""); setQuery(""); setPage(1); }}
            className="round-lg border border-navy/20 px-5 py-3 text-sm font-semibold text-navy/70 hover:bg-navy/5"
          >
            {t("userList.clear")}
          </button>
        )}
      </form>

      <p className="mt-4 text-sm text-navy/50">
        {loading ? t("userList.loading") : `${data.total} ${t("userList.count")}`}
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead>
            <tr className="bg-cream text-left text-xs font-bold uppercase tracking-wide text-navy/70">
              <th className="border border-navy/10 px-3 py-3">#</th>
              <th className="border border-navy/10 px-3 py-3">{t("userList.colId")}</th>
              <th className="border border-navy/10 px-3 py-3">{t("userList.colAadhaar")}</th>
              <th className="border border-navy/10 px-3 py-3">{t("userList.colName")}</th>
              <th className="border border-navy/10 px-3 py-3">{t("userList.colDistrict")}</th>
              <th className="border border-navy/10 px-3 py-3">{t("userList.colBlock")}</th>
              <th className="border border-navy/10 px-3 py-3">{t("userList.colCategory")}</th>
              <th className="border border-navy/10 px-3 py-3">{t("userList.colDate")}</th>
            </tr>
          </thead>
          <tbody>
            {!loading && data.users.length === 0 && (
              <tr>
                <td colSpan={8} className="border border-navy/10 px-3 py-8 text-center text-navy/45">
                  {t("userList.none")}
                </td>
              </tr>
            )}
            {data.users.map((u, i) => (
              <tr key={u._id} className="odd:bg-white even:bg-navy/[0.02]">
                <td className="border border-navy/10 px-3 py-2.5 font-semibold text-navy/50">
                  {(page - 1) * 25 + i + 1}
                </td>
                <td className="border border-navy/10 px-3 py-2.5 font-mono text-navy/70">{u.membershipId || "—"}</td>
                <td className="border border-navy/10 px-3 py-2.5 font-mono text-sky">{u.aadhaarNumber || "—"}</td>
                <td className="font-hi border border-navy/10 px-3 py-2.5 font-semibold text-navy">{u.name}</td>
                <td className="border border-navy/10 px-3 py-2.5 text-navy/70">{u.postingDistrict?.name || "—"}</td>
                <td className="border border-navy/10 px-3 py-2.5 text-navy/70">{u.postingBlock?.name || "—"}</td>
                <td className="border border-navy/10 px-3 py-2.5 font-semibold text-rust">
                  {CAT[u.userType] ? CAT[u.userType][lang === "hi" ? "hi" : "en"] : u.userType}
                </td>
                <td className="border border-navy/10 px-3 py-2.5 text-navy/60">{fmtDate(u.joinedAt || u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="round-lg border border-navy/20 px-4 py-2 text-sm font-semibold text-navy disabled:opacity-40"
          >
            ← {t("userList.prev")}
          </button>
          <span className="text-sm text-navy/60">
            {page} / {data.pages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(data.pages, p + 1))}
            disabled={page >= data.pages}
            className="round-lg border border-navy/20 px-4 py-2 text-sm font-semibold text-navy disabled:opacity-40"
          >
            {t("userList.next")} →
          </button>
        </div>
      )}
    </div>
  );
}
