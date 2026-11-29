import { useEffect, useEffectEvent, useState } from "react";

const DELAY_MS = 300;

/** A search box that reports its text after typing pauses. */
export default function SearchField({ value, onChange, label, placeholder }) {
  const [text, setText] = useState(value);

  // Follow outside changes, such as "Clear filters".
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value);
  }

  // Always the latest onChange: an older one would undo filters picked meanwhile.
  const report = useEffectEvent(onChange);

  useEffect(() => {
    if (text === value) return undefined;
    const timer = setTimeout(() => report(text), DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, value]);

  return (
    <label className="toolbar-field toolbar-grow">
      <span>{label}</span>
      <input
        className="control"
        type="search"
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
      />
    </label>
  );
}
