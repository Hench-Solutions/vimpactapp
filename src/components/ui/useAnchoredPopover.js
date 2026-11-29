import { useEffect, useId, useRef, useState } from "react";

const GAP = 6;
const EDGE = 8;

/**
 * A panel in the browser's top layer (never clipped by tables or dialogs),
 * placed under its trigger. The browser handles Escape and outside clicks.
 */
export function useAnchoredPopover({ align = "start" } = {}) {
  const id = useId();
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const [open, setOpen] = useState(false);

  const close = () => panelRef.current?.hidePopover();

  function onToggle(event) {
    const isOpen = event.newState === "open";
    setOpen(isOpen);
    if (!isOpen) return;
    const panel = panelRef.current;
    const anchor = triggerRef.current.getBoundingClientRect();
    panel.style.minWidth = `${anchor.width}px`;
    const { offsetWidth: width, offsetHeight: height } = panel;
    const below = anchor.bottom + GAP + height <= window.innerHeight - EDGE;
    const top = below ? anchor.bottom + GAP : anchor.top - GAP - height;
    const left = align === "end" ? anchor.right - width : anchor.left;
    panel.style.top = `${Math.max(EDGE, top)}px`;
    panel.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`;
  }

  // The panel is fixed in place, so close it when the page moves under it.
  useEffect(() => {
    if (!open) return undefined;
    const onScroll = (event) => {
      if (!panelRef.current?.contains(event.target)) close();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return {
    open,
    close,
    show: () => panelRef.current?.showPopover(),
    focusTrigger: () => triggerRef.current?.focus(),
    triggerProps: {
      ref: triggerRef,
      type: "button",
      popoverTarget: id,
      "aria-expanded": open,
      "aria-controls": id,
    },
    panelProps: { id, ref: panelRef, popover: "auto", onToggle },
    panelRef,
  };
}

/** Arrow, Home and End keys move focus between the items of a list. */
export function moveFocus(event, items) {
  const index = items.indexOf(document.activeElement);
  const next = {
    ArrowDown: index + 1,
    ArrowUp: index - 1,
    Home: 0,
    End: items.length - 1,
  }[event.key];
  if (next === undefined) return false;
  event.preventDefault();
  items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
  return true;
}
