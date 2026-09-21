"use client";

import CustomSelect from "@/components/CustomSelect";

/* Shared presentational bits + formatters for the admin panel. */

export function fmtDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function fmtINR(n) {
  const num = Number(n || 0);
  return "₹" + num.toLocaleString("en-IN");
}

const BADGE_TONES = {
  green: "bg-green/10 text-green ring-green/20",
  amber: "bg-saffron/10 text-saffron ring-saffron/20",
  red: "bg-red-100 text-red-700 ring-red-200",
  slate: "bg-navy/5 text-ink/70 ring-ink/15",
  sky: "bg-sky/10 text-sky ring-sky/20"
};

const STATUS_TONE = {
  active: "green",
  completed: "green",
  approved: "green",
  disbursed: "green",
  resolved: "green",
  read: "sky",
  under_review: "sky",
  pending: "amber",
  ongoing: "amber",
  applied: "amber",
  new: "amber",
  suspended: "red",
  rejected: "red"
};

export function Badge({ children, tone }) {
  const key = tone || STATUS_TONE[children] || "slate";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${BADGE_TONES[key]}`}
    >
      {String(children).replace(/_/g, " ")}
    </span>
  );
}

export function StatCard({ label, value, tone = "navy", hint }) {
  const toneCls =
    { green: "text-green", saffron: "text-saffron", red: "text-red-600", sky: "text-sky", navy: "text-ink" }[
      tone
    ] || "text-ink";
  return (
    <div className="rounded-xl border border-ink/10 bg-white p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink/50">{label}</p>
      <p className={`mt-2 text-3xl font-extrabold ${toneCls}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-ink/45">{hint}</p>}
    </div>
  );
}

export function Th({ children, className = "" }) {
  return <th className={`whitespace-nowrap px-4 py-3 text-left font-semibold ${className}`}>{children}</th>;
}

export function Td({ children, className = "" }) {
  return <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>;
}

export function TableShell({ head, children }) {
  return (
    <div className="-mx-4 mt-4 overflow-x-auto border-y border-ink/10 bg-white shadow-sm sm:mx-0 sm:rounded-xl sm:border">
      <table className="w-full min-w-full text-sm sm:min-w-[640px]">
        <thead className="bg-navy text-white">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y divide-ink/10">{children}</tbody>
      </table>
    </div>
  );
}

export function EmptyRow({ colSpan, children = "Nothing here yet." }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-ink/45">
        {children}
      </td>
    </tr>
  );
}

export function Pager({ page, pages, onPage }) {
  if (!pages || pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm">
      <button
        onClick={() => onPage(page - 1)}
        disabled={page <= 1}
        className="rounded-md border border-ink/20 px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
      >
        ← Prev
      </button>
      <span className="text-ink/60">
        Page {page} of {pages}
      </span>
      <button
        onClick={() => onPage(page + 1)}
        disabled={page >= pages}
        className="rounded-md border border-ink/20 px-3 py-1.5 font-semibold text-ink disabled:opacity-40"
      >
        Next →
      </button>
    </div>
  );
}

export function Toolbar({ children }) {
  return <div className="mt-6 flex flex-wrap items-end gap-3">{children}</div>;
}

export function SelectField({ label, value, onChange, options, allLabel = "All" }) {
  const norm = options.map((o) =>
    typeof o === "object" ? { value: o.value ?? o, label: o.label ?? o } : { value: o, label: o }
  );
  // Every admin filter uses the same custom panel (a search box appears inside
  // automatically for long lists like districts/states).
  return (
    <label className="block w-full text-sm sm:w-auto">
      <span className="mb-1 block font-medium text-ink/70">{label}</span>
      <div className="w-full sm:w-52">
        <CustomSelect
          options={[{ value: "", label: allLabel }, ...norm]}
          value={value}
          onChange={onChange}
          placeholder={allLabel}
        />
      </div>
    </label>
  );
}

export function DateField({ label, value, onChange }) {
  return (
    <label className="block w-full text-sm sm:w-auto">
      <span className="mb-1 block font-medium text-ink/70">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-ink focus:border-saffron focus:outline-none sm:w-40"
      />
    </label>
  );
}

export function SearchField({ value, onChange, placeholder = "Search…" }) {
  return (
    <label className="block w-full text-sm sm:w-auto">
      <span className="mb-1 block font-medium text-ink/70">Search</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-ink placeholder:text-ink/35 focus:border-saffron focus:outline-none sm:w-64"
      />
    </label>
  );
}

export function PageHeading({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink/55">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function btn(kind = "primary") {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:opacity-50";
  return (
    {
      primary: `${base} bg-saffron text-white hover:brightness-95`,
      ghost: `${base} border border-ink/20 text-ink hover:bg-navy/5`,
      danger: `${base} border border-red-300 text-red-600 hover:bg-red-50`,
      success: `${base} bg-green text-white hover:brightness-95`
    }[kind] || base
  );
}
