import { setVisual, useVisual } from "../lib/useVisual";

const OPTIONS = [
  { value: "green", label: "Modern" },
  { value: "charcoal", label: "Classic" },
];

export default function DesignToggle({ compact = false, floating = false }) {
  const visual = useVisual();

  return (
    <div
      className={`design-toggle ${compact ? "compact" : ""} ${floating ? "floating" : ""}`}
      role="group"
      aria-label="Visual theme"
    >
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          className={visual === option.value ? "active" : ""}
          aria-pressed={visual === option.value}
          onClick={() => setVisual(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
