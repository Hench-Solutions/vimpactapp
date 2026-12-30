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
  value,
  onChange,
  disabled,
  placeholder,
}) {
  const pop = useAnchoredPopover();
  const [term, setTerm] = useState("");
  const selected = items.find((item) => item.itemId === value);
  const matches = useMemo(() => {
    // Every word typed must appear, in any order: "phenyl 5" finds both.
    const words = term.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return items;
    const found = items.filter((item) => {
      const text = `${item.itemName} ${item.skuCode || ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    // Enter should pick the item named exactly that, wherever it is listed.
    const whole = words.join(" ");
    const exact = (item) =>
      [item.itemName, item.skuCode || ""].some(
        (text) => text.toLowerCase().split(/\s+/).join(" ") === whole,
      );
    return [...found.filter(exact), ...found.filter((item) => !exact(item))];
  }, [items, term]);
  const shown = matches.slice(0, LIMIT);
  const hidden = matches.length - shown.length;
  // What Enter picks, once something is typed.
  const next = term.trim() && shown[0];

  useEffect(() => {
    if (pop.open) pop.panelRef.current?.querySelector("input")?.focus();
  }, [pop.open, pop.panelRef]);

  function choose(item) {
    setTerm("");
    pop.close();
    pop.focusTrigger();
    onChange(item.itemId);
  }

  function onTriggerKey(event) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      pop.show();
    } else if (
      event.key.length === 1 &&
      event.key !== " " &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      // Typing on the closed picker starts a search.
      event.preventDefault();
      // Keys typed before the search box has focus add to the first.
      const typing = pop.panelRef.current?.matches(":popover-open");
      setTerm((typed) => (typing ? typed + event.key : event.key));
      pop.show();
    }
  }

  function onPanelKey(event) {
    const options = itemsIn(pop.panelRef.current);
    if (event.target.matches("input")) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        options[0]?.focus();
      } else if (event.key === "Enter") {
        event.preventDefault(); // must not submit the form around it
        if (next) choose(next);
      } else if (event.key === "Tab") {
        pop.close();
        pop.focusTrigger();
      }
      return;
    }
    if (event.key === "ArrowUp" && event.target === options[0]) {
      event.preventDefault();
      pop.panelRef.current.querySelector("input").focus();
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
        title={selected?.itemName}
        onClick={() => setTerm("")}
        onKeyDown={onTriggerKey}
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
          placeholder="Type part of a name or SKU"
          aria-label="Search items"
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
            className={`menu-item ${item === next ? "next" : ""}`}
            onClick={() => choose(item)}
          >
            <span>
              {item.itemName}
              <small>
                {[item.groupName, item.skuCode].filter(Boolean).join(" · ")}
              </small>
            </span>
            <em>{item.unitCode}</em>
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
