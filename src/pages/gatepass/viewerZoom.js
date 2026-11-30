/** Sums for the photo viewer. Zoom 1 shows the whole picture. */
export const ZOOM_MAX = 5;
const ZOOM_STEP = 0.25;

export const clampZoom = (zoom) => Math.min(ZOOM_MAX, Math.max(1, zoom));

/** The share of the viewer's width at which the whole picture is visible. */
export function fitPageZoom(picture, viewer) {
  const zoom = (viewer.h * picture.w) / (viewer.w * picture.h);
  return zoom > 0 && zoom < 1 ? zoom : 1;
}

/** The zoom at which the picture is as wide as the viewer. */
export const fillWidthZoom = (fitPage) => clampZoom(1 / fitPage);

/** The next quarter step in a direction (1 in, -1 out). */
export function stepZoom(zoom, direction) {
  const steps = zoom / ZOOM_STEP;
  // The small allowance stops 1.25 counting as just below or above itself.
  const next =
    direction > 0 ? Math.floor(steps + 1e-6) + 1 : Math.ceil(steps - 1e-6) - 1;
  return clampZoom(next * ZOOM_STEP);
}

// One axis at a time. `at` is a distance from the viewer's edge, `offset` is where
// the picture starts inside the scrolled area, and `size` is its length.

/** Which part of the picture (0 to 1) is under `at`. */
export const pointUnder = (scroll, at, offset, size) =>
  (scroll + at - offset) / size;

/** The scroll position that puts that part back under `at`. */
export const scrollFor = (point, size, offset, at) =>
  offset + point * size - at;
