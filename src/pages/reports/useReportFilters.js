import { useState } from "react";

import { toIsoDay } from "../../lib/format";
import { useListParams } from "../../lib/useListParams";
import { yearStart } from "./reportRows";

/**
 * A report's filters: `draft` is what is typed or chosen, `asked` what the
 * report on screen was made with. A change counts once Generate is pressed.
 * names: the filters, always with "from" and "to".
 * atOnce: the report for this financial year shows without pressing Generate.
 */
export function useReportFilters(names, { atOnce = false } = {}) {
  const { page, pageSize, get, update } = useListParams();
  const given = Object.fromEntries(names.map((name) => [name, get(name)]));
  const chosen = Object.values(given).some(Boolean);
  const today = toIsoDay(new Date());
  // A report opens ready for this financial year up to today.
  const start =
    chosen ? given : { ...given, from: yearStart(today), to: today };
  const asked = atOnce ? start : given;
  const generated = atOnce || chosen;
  const [draft, setDraft] = useState(start);
  const [needed, setNeeded] = useState("");

  // Back and Forward change the address: the boxes follow it.
  const [followed, setFollowed] = useState(JSON.stringify(asked));
  if (followed !== JSON.stringify(asked)) {
    setFollowed(JSON.stringify(asked));
    setDraft(start);
  }

  /** Asks for the draft; refresh(draft, same) must get its data anew. */
  function submit(refresh) {
    if (!Object.values(draft).some((value) => value.trim())) {
      setNeeded("Choose a date range or enter some text first.");
      return;
    }
    setNeeded("");
    const same = names.every((name) => draft[name] === asked[name]);
    refresh(draft, same);
    if (!same) update(draft);
  }

  const sort = { name: get("sort"), down: get("dir") === "down" };
  /** Up, then down, then the report's own order again. */
  function sortBy(name) {
    if (sort.name !== name) update({ sort: name, dir: "" });
    else if (!sort.down) update({ dir: "down" });
    else update({ sort: "", dir: "" });
  }

  return {
    ...{ page, pageSize, get, update, today },
    ...{ asked, generated, draft, setDraft, needed, submit, sort, sortBy },
  };
}
