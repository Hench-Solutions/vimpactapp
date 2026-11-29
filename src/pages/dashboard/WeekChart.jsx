import { formatDate, fromIsoDay } from "../../lib/format";

const weekday = (iso) =>
  fromIsoDay(iso).toLocaleDateString("en-GB", { weekday: "short" });

const passes = (n) => `${n} gate ${n === 1 ? "pass" : "passes"}`;

/** One series: gate passes per day. Each bar opens that day's list. */
export default function WeekChart({ days, onSelect }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const busiest = days.findIndex((d) => d.count === max);

  return (
    <ol className="week-chart">
      {days.map((day, i) => {
        const isToday = i === days.length - 1;
        const text = `${formatDate(fromIsoDay(day.date))}: ${passes(day.count)}`;
        return (
          <li key={day.date}>
            <button
              type="button"
              className={`week-day ${isToday ? "today" : ""}`}
              onClick={() => onSelect(day.date)}
              aria-label={text}
            >
              <span className="week-tooltip" aria-hidden="true">
                {text}
              </span>
              <span className="week-plot" aria-hidden="true">
                {/* Only the busiest day and today are labelled. */}
                {(isToday || i === busiest) && day.count > 0 && (
                  <span className="week-value">{day.count}</span>
                )}
                <span
                  className="week-bar"
                  style={{ height: `${(day.count / max) * 100}%` }}
                />
              </span>
              <span className="week-label" aria-hidden="true">
                {isToday ? "Today" : weekday(day.date)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
