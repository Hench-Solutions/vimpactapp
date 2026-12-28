import { useState } from "react";

import { toIsoDay } from "../../lib/format";
import { useListParams } from "../../lib/useListParams";
import { yearStart } from "./reportRows";

/**
 * A screen's filters: `draft` is what is typed or chosen, `asked` what the
 * table on screen was made with. A change counts once Generate is pressed.
 * names: the filters. With "from" and "to" they start as this financial year.
 * atOnce: the table shows without pressing Generate.
 */
export function useReportFilters(names, { atOnce = false } = {}) {
  const { page, pageSize, get, update, sort, sortBy } = useListParams();
  const given = Object.fromEntries(names.map((name) => [name, get(name)]));
  const chosen = Object.values(given).some(Boolean);
  const today = toIsoDay(new Date());
  const blank = Object.fromEntries(names.map((name) => [name, ""]));
  const dated = names.includes("from");
  // A dated screen opens ready for this financial year up to today.
  const fresh = dated ? { ...blank, from: yearStart(today), to: today } : blank;
  const start = chosen ? given : fresh;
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
    if (dated && !Object.values(draft).some((value) => value.trim())) {
      setNeeded("Choose a date range or enter some text first.");
      return;
    }
    // A date typed into the address can still be past today.
    if (dated && (draft.from > today || draft.to > today)) {
      setNeeded("Dates cannot be after today.");
      return;
    }
    setNeeded("");
    const same = names.every((name) => draft[name] === asked[name]);
    refresh(draft, same);
    if (!same) update(draft);
  }

  return {
    ...{ page, pageSize, get, update, today },
    ...{ asked, generated, draft, setDraft, needed, submit, sort, sortBy },
  };
}
