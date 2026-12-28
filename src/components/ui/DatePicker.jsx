import { useEffect, useState } from "react";

import { formatDate, fromIsoDay, toIsoDay } from "../../lib/format";
import { useAnchoredPopover } from "./useAnchoredPopover";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const STEP = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

const addDays = (date, n) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);

/** Same day n months away, kept inside that month (31 Jan + 1 → 28 Feb). */
function addMonths(date, n) {
  const last = new Date(date.getFullYear(), date.getMonth() + n + 1, 0);
  return new Date(
    last.getFullYear(),
    last.getMonth(),
    Math.min(date.getDate(), last.getDate()),
  );
}

/** Themed date field. value and onChange use "YYYY-MM-DD", or "" for none. */
export default function DatePicker({
  value,
  onChange,
  label,
  min,
  max,
  placeholder = "Select date",
}) {
  const pop = useAnchoredPopover();
  const [cursor, setCursor] = useState(() => new Date());

  useEffect(() => {
    if (!pop.open) return;
    pop.panelRef.current?.querySelector('[data-cursor="true"]')?.focus();
  }, [pop.open, pop.panelRef, cursor]);

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const today = toIsoDay(new Date());
  // Every date here has already happened: never past today.
  const allowed = (iso) => (!min || iso >= min) && iso <= (max || today);

  function pick(iso) {
    pop.close();
    pop.focusTrigger();
    onChange(iso);
  }

  function onGridKey(event) {
    const next =
      event.key in STEP ? addDays(cursor, STEP[event.key])
      : event.key === "PageUp" ? addMonths(cursor, -1)
      : event.key === "PageDown" ? addMonths(cursor, 1)
      : null;
    if (!next) return;
    event.preventDefault();
    setCursor(next);
  }

  const navButton = (text, months, name) => (
    <button
      type="button"
      className="calendar-nav"
      aria-label={name}
      onClick={() => setCursor(addMonths(cursor, months))}
    >
      {text}
    </button>
  );

  return (
    <>
      <button
        {...pop.triggerProps}
        // Open on the chosen month.
        onClick={() => setCursor(fromIsoDay(value) ?? new Date())}
        className="control control-select"
        aria-haspopup="dialog"
        aria-label={`${label}: ${value ? formatDate(fromIsoDay(value)) : placeholder}`}
      >
        <span className={value ? "" : "control-placeholder"}>
          {value ? formatDate(fromIsoDay(value)) : placeholder}
        </span>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 10.5h16M8 3.5V7M16 3.5V7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <div
        {...pop.panelProps}
        className="popover calendar"
        role="dialog"
        aria-label={label}
      >
        <div className="calendar-head">
          {navButton("«", -12, "Previous year")}
          {navButton("‹", -1, "Previous month")}
          <strong aria-live="polite">
            {cursor.toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })}
          </strong>
          {navButton("›", 1, "Next month")}
          {navButton("»", 12, "Next year")}
        </div>
        <div className="calendar-grid" role="grid" onKeyDown={onGridKey}>
          {WEEKDAYS.map((day) => (
            <span key={day} className="calendar-weekday">
              {day}
            </span>
          ))}
          {days.map((day) => {
            const iso = toIsoDay(day);
            const isCursor = iso === toIsoDay(cursor);
            return (
              <button
                key={iso}
                type="button"
                className={[
                  "calendar-day",
                  day.getMonth() !== cursor.getMonth() && "outside",
                  iso === today && "today",
                  iso === value && "selected",
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-cursor={isCursor}
                tabIndex={isCursor ? 0 : -1}
                aria-pressed={iso === value}
                aria-label={formatDate(day)}
                aria-disabled={!allowed(iso)}
                onClick={() => allowed(iso) && pick(iso)}
              >
                {day.getDate()}
              </button>
            );
          })}
        </div>
        <div className="calendar-foot">
          <button
            type="button"
            className="btn btn-link"
            onClick={() => pick("")}
          >
            Clear
          </button>
          <button
            type="button"
            className="btn btn-link"
            disabled={!allowed(today)}
            onClick={() => pick(today)}
          >
            Today
          </button>
        </div>
      </div>
    </>
  );
}
