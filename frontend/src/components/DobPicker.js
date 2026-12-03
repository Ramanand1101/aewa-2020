"use client";

// A native <input type="date"> renders its popup using the device's own OS
// locale — on many Android phones that shows mm/dd/yyyy regardless of what
// the app's UI language is, which reads as wrong to users expecting
// dd/mm/yyyy. Three explicit Day/Month/Year selects sidestep that entirely
// since we control the rendering ourselves.

import { useEffect, useState } from "react";
import CustomSelect from "./CustomSelect";

const pad2 = (n) => String(n).padStart(2, "0");
const daysInMonth = (month, year) => new Date(year || 2000, month || 1, 0).getDate();

/**
 * value / onChange use the same "yyyy-mm-dd" string as a native date input,
 * so this is a drop-in replacement.
 */
export default function DobPicker({ value, onChange, maxDate, minYear = 1920 }) {
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");

  useEffect(() => {
    if (value) {
      const [y, m, d] = value.split("-");
      setYear(y);
      setMonth(m);
      setDay(d);
    } else {
      setYear("");
      setMonth("");
      setDay("");
    }
  }, [value]);

  const maxY = maxDate ? Number(maxDate.slice(0, 4)) : new Date().getFullYear();
  const years = Array.from({ length: maxY - minYear + 1 }, (_, i) => {
    const y = maxY - i;
    return { value: String(y), label: String(y) };
  });
  const months = Array.from({ length: 12 }, (_, i) => ({ value: pad2(i + 1), label: pad2(i + 1) }));
  const dim = daysInMonth(Number(month), Number(year));
  const days = Array.from({ length: dim }, (_, i) => ({ value: pad2(i + 1), label: pad2(i + 1) }));

  function commit(d, m, y) {
    setDay(d);
    setMonth(m);
    setYear(y);
    if (d && m && y) {
      const clampedDay = pad2(Math.min(Number(d), daysInMonth(Number(m), Number(y))));
      onChange(`${y}-${m}-${clampedDay}`);
    }
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      <CustomSelect options={days} value={day} onChange={(v) => commit(v, month, year)} placeholder="DD" />
      <CustomSelect options={months} value={month} onChange={(v) => commit(day, v, year)} placeholder="MM" />
      <CustomSelect options={years} value={year} onChange={(v) => commit(day, month, v)} placeholder="YYYY" />
    </div>
  );
}
