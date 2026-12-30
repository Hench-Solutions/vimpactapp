import { useEffect, useMemo, useState } from "react";

import { ChevronDownIcon } from "../../components/Icons";
import {
  moveFocus,
  useAnchoredPopover,
} from "../../components/ui/useAnchoredPopover";

const LIMIT = 80;

const itemsIn = (panel) => [
  ...(panel?.querySelectorAll('[role="option"]') ?? []),
];

/** Type to filter items by name or SKU, then pick one. */
export default function ItemSearch({
  items,
  counted,
  value,
  onChange,
  disabled,
  placeholder,
}) {
  const pop = useAnchoredPopover();
  const [term, setTerm] = useState("");
  const selected = items.find((item) => item.itemId === value);
  const matches = useMemo(() => {
    const q = term.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.itemName.toLowerCase().includes(q) ||
        (item.skuCode || "").toLowerCase().includes(q),
    );
  }, [items, term]);
  const shown = matches.slice(0, LIMIT);
  const hidden = matches.length - shown.length;

  useEffect(() => {
    if (pop.open) pop.panelRef.current?.querySelector("input")?.focus();
  }, [pop.open, pop.panelRef]);

  function choose(item) {
    setTerm("");
    pop.close();
    pop.focusTrigger();
    onChange(item.itemId);
  }

  function onPanelKey(event) {
    const options = itemsIn(pop.panelRef.current);
    if (event.target.matches("input")) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        options[0]?.focus();
      } else if (event.key === "Enter") {
        event.preventDefault(); // must not submit the form around it
        if (shown[0]) choose(shown[0]);
      }
      return;
    }
    if (moveFocus(event, options)) return;
    if (event.key === "Tab") pop.close();
  }

  return (
    <>
      <button
        {...pop.triggerProps}
        className="control control-select"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-label={`Item: ${selected?.itemName ?? placeholder}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            pop.show();
          }
        }}
      >
        <span className={selected ? "" : "control-placeholder"}>
          {selected?.itemName ?? placeholder}
        </span>
        <ChevronDownIcon size={16} />
      </button>
      <div
        {...pop.panelProps}
        className="popover menu stock-search-menu"
        role="listbox"
        aria-label="Items"
        onKeyDown={onPanelKey}
      >
        <input
          className="control"
          placeholder="Type part of a name"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        {shown.length === 0 && (
          <p className="stock-search-empty">No item matches that.</p>
        )}
        {shown.map((item) => (
          <button
            key={item.itemId}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={item.itemId === value}
            className="menu-item"
            onClick={() => choose(item)}
          >
            <span>
              {item.itemName}
              {item.skuCode ? ` · ${item.skuCode}` : ""}
              <small>
                {item.groupName}
                {counted.has(item.itemId) && " · Already added"}
              </small>
            </span>
          </button>
        ))}
        {hidden > 0 && (
          <p className="stock-search-empty">
            {hidden} more. Type to narrow the list.
          </p>
        )}
      </div>
    </>
  );
}
