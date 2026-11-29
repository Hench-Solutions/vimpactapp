import { expect, mock, test } from "bun:test";

// Only the cache logic is under test, so React is a stand-in that renders once.
mock.module("react", () => ({
  useState: (v) => [typeof v === "function" ? v() : v, () => {}],
  useEffect: () => {},
  useCallback: (fn) => fn,
  useSyncExternalStore: () => 0,
}));
const { useResource } = await import("../src/lib/useResource.js");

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
