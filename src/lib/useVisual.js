import { useEffect, useState } from "react";

const KEY = "vimpactapp:visual";
const EVENT = "vimpactapp:visualchange";

// "green" is the Modern look and the default; "charcoal" is Classic.
const readVisual = () =>
  localStorage.getItem(KEY) === "charcoal" ? "charcoal" : "green";

export function applyVisual(value = readVisual()) {
  if (value === "green")
    document.documentElement.setAttribute("data-visual", "green");
  else document.documentElement.removeAttribute("data-visual");
}

export function setVisual(value) {
  localStorage.setItem(KEY, value);
  applyVisual(value);
  window.dispatchEvent(new Event(EVENT));
}

export function useVisual() {
  const [visual, setLocal] = useState(readVisual);
  useEffect(() => {
    const onChange = () => setLocal(readVisual());
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  return visual;
}
