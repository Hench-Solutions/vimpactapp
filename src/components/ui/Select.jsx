import { useEffect } from "react";

import { CheckIcon, ChevronDownIcon } from "../Icons";
import { moveFocus, useAnchoredPopover } from "./useAnchoredPopover";

const optionsIn = (panel) => [
  ...(panel?.querySelectorAll('[role="option"]') ?? []),
];

/** Themed replacement for <select>, whose popup browsers do not let us style. */
export default function Select({
  value,
  options,
  onChange,
  label,
  placeholder = "Choose…",
  disabled = false,
}) {
  const pop = useAnchoredPopover();
  const selected = options.find((o) => o.value === value);
  const items = () => optionsIn(pop.panelRef.current);

  useEffect(() => {
    if (!pop.open) return;
    const list = optionsIn(pop.panelRef.current);
    (list.find((el) => el.ariaSelected === "true") ?? list[0])?.focus();
  }, [pop.open, pop.panelRef]);

  function choose(next) {
    pop.close();
    pop.focusTrigger();
    if (next !== value) onChange(next);
  }

  function onListKey(event) {
    if (moveFocus(event, items())) return;
    if (event.key === "Tab") pop.close();
    if (event.key.length === 1 && event.key !== " ") {
      items()
        .find((el) =>
          el.textContent.toLowerCase().startsWith(event.key.toLowerCase()),
        )
        ?.focus();
    }
  }

  return (
    <>
      <button
        {...pop.triggerProps}
        className="control control-select"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-label={`${label}: ${selected?.label ?? placeholder}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            pop.show();
          }
        }}
      >
        <span className={selected ? "" : "control-placeholder"}>
          {selected?.label ?? placeholder}
        </span>
        <ChevronDownIcon size={16} />
      </button>
      <div
        {...pop.panelProps}
        className="popover menu"
        role="listbox"
        aria-label={label}
        onKeyDown={onListKey}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={option.value === value}
            className="menu-item"
            onClick={() => choose(option.value)}
          >
            <span>{option.label}</span>
            {option.value === value && <CheckIcon size={15} />}
          </button>
        ))}
      </div>
    </>
  );
}
