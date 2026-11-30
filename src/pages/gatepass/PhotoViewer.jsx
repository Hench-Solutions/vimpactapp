import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  clampZoom,
  fillWidthZoom,
  fitPageZoom,
  pointUnder,
  scrollFor,
  stepZoom,
  ZOOM_MAX,
} from "./viewerZoom";

/**
 * Reads a document next to the form: the whole page to start (100%), zoom with
 * the buttons, Ctrl/⌘ + wheel or a pinch, and move by scrolling, dragging or
 * arrow keys. "Fill width" uses the whole panel and starts from the top.
 *
 * The scrolling area is positioned over its box, so its size never depends on
 * the picture. `pictureKey` changes with another picture and resets the view.
 * `fallback` replaces the picture when it cannot be shown.
 */
export default function PhotoViewer({
  tabs,
  pictureKey,
  src,
  alt,
  onError,
  fallback,
}) {
  const [zoom, setZoom] = useState(1);
  const [picture, setPicture] = useState(null); // its own size, once loaded
  // The share of the width that shows the whole picture; null until measured.
  const [fitPage, setFitPage] = useState(null);
  const [panning, setPanning] = useState(false);
  const [shownKey, setShownKey] = useState(pictureKey);
  if (shownKey !== pictureKey) {
    setShownKey(pictureKey);
    setZoom(1);
    setPicture(null);
    setFitPage(null);
  }

  const scrollerRef = useRef(null);
  const imageRef = useRef(null);
  const anchorRef = useRef(null); // what to keep still through the next zoom
  const dragRef = useRef(null);
  const pinchRef = useRef(1);

  const ready = !!fitPage && !fallback;
  const zoomRef = useRef(zoom); // the latest, between quick events
  const canPan = ready && zoom > 1.001;

  /** Zoom while the spot at (x, y) in the viewer stays under it. */
  function zoomTo(next, at) {
    const box = scrollerRef.current;
    const image = imageRef.current;
    if (!ready || !box || !image) return;
    const clamped = clampZoom(next);
    if (clamped === zoomRef.current) return;
    const x = at?.x ?? box.clientWidth / 2;
    const y = at?.y ?? box.clientHeight / 2;
    anchorRef.current = {
      x,
      y,
      px: pointUnder(box.scrollLeft, x, image.offsetLeft, image.offsetWidth),
      py: pointUnder(box.scrollTop, y, image.offsetTop, image.offsetHeight),
    };
    zoomRef.current = clamped;
    setZoom(clamped);
  }

  // Runs after the new size is laid out and before it is painted: no jump.
  useLayoutEffect(() => {
    zoomRef.current = zoom;
    const anchor = anchorRef.current;
    const box = scrollerRef.current;
    const image = imageRef.current;
    anchorRef.current = null;
    if (!anchor || !box || !image) return;
    const { x, y, px, py } = anchor;
    box.scrollLeft = scrollFor(px, image.offsetWidth, image.offsetLeft, x);
    box.scrollTop = scrollFor(py, image.offsetHeight, image.offsetTop, y);
  }, [zoom]);

  useLayoutEffect(() => {
    scrollerRef.current?.scrollTo(0, 0);
  }, [pictureKey]);

  // "Whole page" depends on both sizes. Observing reports once straight away,
  // then on every resize.
  useEffect(() => {
    const box = scrollerRef.current;
    if (!box || !picture) return undefined;
    const observer = new ResizeObserver(() =>
      setFitPage(
        fitPageZoom(picture, { w: box.clientWidth, h: box.clientHeight }),
      ),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, [picture, fallback]);

  const spot = (event) => {
    const rect = scrollerRef.current.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  // These must be real listeners: React's cannot stop the browser zooming the page.
  const onZoomGesture = useEffectEvent((event) => {
    if (event.type === "wheel") {
      // A pinch on a trackpad arrives as Ctrl + wheel. Plain wheel just scrolls.
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = Math.max(-25, Math.min(25, event.deltaY));
      zoomTo(zoomRef.current * Math.exp(-delta / 100), spot(event));
      return;
    }
    // Safari reports pinches as gesture events instead.
    event.preventDefault();
    if (event.type === "gesturestart") pinchRef.current = zoomRef.current;
    else zoomTo(pinchRef.current * event.scale, spot(event));
  });

  useEffect(() => {
    const box = scrollerRef.current;
    if (!box) return undefined;
    const types = ["wheel", "gesturestart", "gesturechange"];
    const listener = (event) => onZoomGesture(event);
    types.forEach((type) =>
      box.addEventListener(type, listener, { passive: false }),
    );
    return () =>
      types.forEach((type) => box.removeEventListener(type, listener));
  }, [fallback]);

  // A tall page shown whole leaves the sides empty; this uses them.
  const fill = ready ? fillWidthZoom(fitPage) : 1;

  function fillWidth() {
    const box = scrollerRef.current;
    if (zoomRef.current === fill) return box?.scrollTo(0, 0);
    // Keep the picture's top left corner in the viewer's top left corner.
    anchorRef.current = { x: 0, y: 0, px: 0, py: 0 };
    zoomRef.current = fill;
    setZoom(fill);
  }

  function reset() {
    anchorRef.current = null;
    zoomRef.current = 1;
    setZoom(1);
    scrollerRef.current?.scrollTo(0, 0);
  }

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "+" || event.key === "=") zoomTo(stepZoom(zoom, 1));
    else if (event.key === "-") zoomTo(stepZoom(zoom, -1));
    else if (event.key === "0") reset();
    else return; // arrows and page keys scroll by themselves
    event.preventDefault();
  }

  // Drag with a mouse. Touch screens already scroll by dragging.
  function onPointerDown(event) {
    if (!canPan || event.pointerType !== "mouse" || event.button !== 0) return;
    const box = scrollerRef.current;
    box.setPointerCapture(event.pointerId);
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      left: box.scrollLeft,
      top: box.scrollTop,
    };
    setPanning(true);
  }

  function onPointerMove(event) {
    const drag = dragRef.current;
    if (!drag) return;
    const box = scrollerRef.current;
    box.scrollLeft = drag.left - (event.clientX - drag.x);
    box.scrollTop = drag.top - (event.clientY - drag.y);
  }

  function endDrag() {
    dragRef.current = null;
    setPanning(false);
  }

  return (
    <div className="gpd-viewer">
      <div className="gpd-viewer-bar">
        {tabs}
        {!fallback && (
          <div
            className="gpd-viewer-zoom"
            role="toolbar"
            aria-label="Image zoom"
          >
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => zoomTo(stepZoom(zoom, -1))}
              disabled={!ready || zoom <= 1}
              aria-label="Zoom out"
              title="Zoom out (−)"
            >
              −
            </button>
            <span className="gpd-viewer-zoom-label" aria-live="polite">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => zoomTo(stepZoom(zoom, 1))}
              disabled={!ready || zoom >= ZOOM_MAX}
              aria-label="Zoom in"
              title="Zoom in (+)"
            >
              +
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={fillWidth}
              // Nothing to gain when the whole picture already spans the width.
              disabled={!ready || fill <= 1.001}
              title="Use the whole panel width, from the top"
            >
              Fill width
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={reset}
              disabled={!ready}
              title="Show the whole page (0)"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {fallback ?? (
        <div className="gpd-viewer-stage">
          <div
            ref={scrollerRef}
            className={`gpd-viewer-scroller${canPan ? " can-pan" : ""}${panning ? " is-panning" : ""}`}
            // Focusable so the keyboard can scroll and zoom it.
            tabIndex={0}
            role="region"
            aria-label={`${alt}. Scroll to move, plus and minus to zoom, 0 to reset.`}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <img
              key={pictureKey}
              ref={imageRef}
              src={src}
              alt={alt}
              className="gpd-viewer-img"
              // A share of the viewer's width, so no sizes need working out.
              style={{
                width: `${zoom * (fitPage ?? 1) * 100}%`,
                visibility: fitPage ? "visible" : "hidden",
              }}
              onLoad={(event) =>
                setPicture({
                  w: event.currentTarget.naturalWidth,
                  h: event.currentTarget.naturalHeight,
                })
              }
              onError={onError}
              draggable={false}
            />
          </div>
        </div>
      )}
    </div>
  );
}
