import { useEffect } from "react";

import { moveFocus, useAnchoredPopover } from "./useAnchoredPopover";

const itemsIn = (panel) => [
  ...(panel?.querySelectorAll('[role="menuitem"]') ?? []),
];

/** "More actions" button for a table row. items: [{ label, onSelect, danger }] */
export default function ActionMenu({ label, items }) {
  const pop = useAnchoredPopover({ align: "end" });
  const buttons = () => itemsIn(pop.panelRef.current);

  useEffect(() => {
    if (pop.open) itemsIn(pop.panelRef.current)[0]?.focus();
  }, [pop.open, pop.panelRef]);

  return (
    <>
      <button
        {...pop.triggerProps}
        className="btn btn-secondary btn-sm btn-icon"
        aria-haspopup="menu"
        aria-label={label}
        title="More actions"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M5 12h.01M12 12h.01M19 12h.01"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <div
        {...pop.panelProps}
        className="popover menu"
        role="menu"
        onKeyDown={(e) => {
          if (!moveFocus(e, buttons()) && e.key === "Tab") pop.close();
        }}
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={`menu-item ${item.danger ? "danger" : ""}`}
            onClick={() => {
              pop.close();
              item.onSelect();
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </>
  );
}
