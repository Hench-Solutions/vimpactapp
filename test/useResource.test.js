import { expect, mock, test } from "bun:test";

// Only the cache logic is under test, so React is a stand-in that renders once.
// Effects run only where a test opens a screen.
let runEffects = false;
mock.module("react", () => ({
  useState: (v) => [typeof v === "function" ? v() : v, () => {}],
  useEffect: (fn) => runEffects && fn(),
  useCallback: (fn) => fn,
  useSyncExternalStore: () => 0,
}));
const { invalidate, useResource } = await import("../src/lib/useResource.js");

test("Refresh while a request is running still ends with fresh data", async () => {
  const pending = [];
  const fetcher = () => new Promise((resolve) => pending.push(resolve));
  const first = useResource("k", fetcher).reload();
  const second = useResource("k", fetcher).reload(); // pressed again mid-request
  pending.forEach((resolve, i) => resolve("answer " + (i + 1)));
  await Promise.all([first, second]);
  const now = useResource("k", fetcher);
  expect({ data: now.data, refreshing: now.refreshing }).toEqual({
    data: "answer 2",
    refreshing: false,
  });
});

test("Reset asks again, and a reply sent before it is not shown", async () => {
  runEffects = true;
  try {
    const pending = [];
    const fetcher = () => new Promise((resolve) => pending.push(resolve));
    useResource("reset", fetcher); // the screen opens and asks
    invalidate(""); // Reset
    useResource("reset", fetcher); // the screen opens again
    expect(pending.length).toBe(2);
    pending[1]("after reset");
    pending[0]("before reset");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(useResource("reset", fetcher).data).toBe("after reset");
  } finally {
    runEffects = false;
  }
});
