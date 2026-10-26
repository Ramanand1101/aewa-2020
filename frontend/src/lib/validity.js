// Membership cover always ends on 30 November (backend lib/membership.js),
// stored as 23:59:59 in the server's timezone. Read in IST, a UTC server's
// "30 Nov 23:59:59Z" becomes "1 Dec 05:29" — so the date is formatted in UTC,
// which gives 30 November whichever timezone the server (or viewer) is in.
export function formatValidUntil(value, style = "short") {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    day: "2-digit",
    month: style === "long" ? "long" : "short",
    year: "numeric"
  });
}
