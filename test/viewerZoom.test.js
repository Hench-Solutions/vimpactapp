import { describe, expect, test } from "bun:test";

import {
  clampZoom,
  fillWidthZoom,
  fitPageZoom,
  pointUnder,
  scrollFor,
  stepZoom,
  ZOOM_MAX,
} from "../src/pages/gatepass/viewerZoom";

// The share of the viewer's width at which the whole picture is visible.
describe("a photo opens with all of it visible", () => {
  test("a portrait invoice in a wide viewer has to shrink", () => {
    // At full width 800 it would be 1067 tall; 600 are available.
    expect(fitPageZoom({ w: 1440, h: 1920 }, { w: 800, h: 600 })).toBeCloseTo(
      0.5625,
    );
  });

  test("a landscape picture already fits at full width", () => {
    expect(fitPageZoom({ w: 1920, h: 1080 }, { w: 800, h: 600 })).toBe(1);
  });

  test("unknown sizes fall back to full width", () => {
    expect(fitPageZoom({ w: 0, h: 0 }, { w: 800, h: 600 })).toBe(1);
    expect(fitPageZoom({ w: 100, h: 100 }, { w: 0, h: 0 })).toBe(1);
  });
});

describe("filling the width", () => {
  test("zooms by what the whole-page view left unused at the sides", () => {
    // Whole page uses 40% of the width, so filling it is 2.5 times bigger.
    expect(fillWidthZoom(0.4)).toBeCloseTo(2.5);
  });

  test("changes nothing for a picture that already spans the width", () => {
    expect(fillWidthZoom(1)).toBe(1);
  });

  test("stops at the largest zoom", () => {
    expect(fillWidthZoom(0.1)).toBe(ZOOM_MAX);
  });
});

// Zoom 1 (100%) is the whole picture.
describe("zoom steps", () => {
  test("buttons move between quarter steps and stop at the limits", () => {
    expect(stepZoom(1, 1)).toBe(1.25);
    expect(stepZoom(1, -1)).toBe(1);
    expect(stepZoom(1.25, -1)).toBe(1);
    expect(stepZoom(1.1, 1)).toBe(1.25);
    expect(stepZoom(1.6, -1)).toBe(1.5);
    expect(stepZoom(ZOOM_MAX, 1)).toBe(ZOOM_MAX);
  });

  test("free zoom never hides the picture behind a smaller size", () => {
    expect(clampZoom(0.4)).toBe(1);
    expect(clampZoom(99)).toBe(ZOOM_MAX);
  });
});

test("the spot being looked at stays put while zooming", () => {
  // Picture 800 wide at offset 0, scrolled 100, looking 300px into the viewer.
  const spot = pointUnder(100, 300, 0, 800);
  expect(spot).toBe(0.5);
  // Twice as wide: the middle of the picture is still 300px into the viewer.
  expect(scrollFor(spot, 1600, 0, 300)).toBe(500);
  // Smaller than the viewer and centred: nothing to scroll.
  expect(scrollFor(spot, 400, 200, 300)).toBe(100);
});
