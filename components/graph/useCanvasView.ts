"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";

export type CanvasView = { tx: number; ty: number; k: number };
export type CanvasSize = { width: number; height: number };

export const MIN_SCALE = 0.3;
export const MAX_SCALE = 2.5;
const INITIAL_MIN_SCALE = 0.7;
const FIT_PADDING = 36;
const DRAG_THRESHOLD_PX = 4;
const PAN_KEY_STEP_PX = 56;
const ZOOM_STEP_FACTOR = 1.2;
const WHEEL_ZOOM_SENSITIVITY = 0.0018;
const PINCH_ZOOM_SENSITIVITY = 0.01;
const LINE_HEIGHT_PX = 16;
const PAGE_HEIGHT_PX = 400;
const ZOOM_IDLE_MS = 160;
const TRANSITION_MS = 260; // matches --d-base in app/globals.css
const DEFAULT_VIEW: CanvasView = { tx: FIT_PADDING, ty: FIT_PADDING, k: 1 };

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  startTx: number;
  startTy: number;
  moved: boolean;
};

type AnimationState = {
  from: CanvasView;
  to: CanvasView;
  startTime: number;
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes the fit transform for `layout` inside `size`.
 * Uses `minFloor = 0.7` on initial load (top-aligned when taller) and `MIN_SCALE` for the Fit action.
 */
export function computeFitView(
  layout: { width: number; height: number },
  size: CanvasSize,
  minFloor: number,
): CanvasView {
  const availW = Math.max(1, size.width - FIT_PADDING * 2);
  const availH = Math.max(1, size.height - FIT_PADDING * 2);
  const rawScale = Math.min(availW / Math.max(1, layout.width), availH / Math.max(1, layout.height));
  const k = clamp(rawScale, minFloor, 1);
  const scaledW = layout.width * k;
  const scaledH = layout.height * k;
  const tx = scaledW <= availW ? (size.width - scaledW) / 2 : FIT_PADDING;
  const ty = scaledH <= availH ? (size.height - scaledH) / 2 : FIT_PADDING;
  return { tx, ty, k };
}

/** Zooms around canvas-relative point `(cx, cy)` while clamping scale to `[MIN_SCALE, MAX_SCALE]`. */
export function zoomAroundPoint(view: CanvasView, factor: number, cx: number, cy: number): CanvasView {
  const nextK = clamp(view.k * factor, MIN_SCALE, MAX_SCALE);
  if (nextK === view.k) return view;
  const ratio = nextK / view.k;
  return {
    k: nextK,
    tx: cx - (cx - view.tx) * ratio,
    ty: cy - (cy - view.ty) * ratio,
  };
}

/** Returns a view with graph point `(gx, gy)` placed at the centre of `size`. */
export function centerOnPoint(view: CanvasView, gx: number, gy: number, size: CanvasSize): CanvasView {
  return {
    k: view.k,
    tx: size.width / 2 - gx * view.k,
    ty: size.height / 2 - gy * view.k,
  };
}

// Evaluates `--e-out: cubic-bezier(0.2, 0.8, 0.2, 1)` at progress `t` in `[0, 1]`.
function easeOut(t: number): number {
  const x1 = 0.2;
  const y1 = 0.8;
  const x2 = 0.2;
  const y2 = 1;
  const sampleX = (u: number) => 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const sampleY = (u: number) => 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 10; i++) {
    const mid = (lo + hi) / 2;
    if (sampleX(mid) < t) lo = mid;
    else hi = mid;
  }
  return sampleY((lo + hi) / 2);
}

function normalizeWheelDelta(event: WheelEvent): number {
  if (event.deltaMode === 1) return event.deltaY * LINE_HEIGHT_PX;
  if (event.deltaMode === 2) return event.deltaY * PAGE_HEIGHT_PX;
  return event.deltaY;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type UseCanvasViewOptions = {
  canvasRef: RefObject<HTMLDivElement | null>;
  layout: { width: number; height: number };
  resetKey: string;
  onInteractionStart?: () => void;
};

export type UseCanvasViewResult = {
  view: CanvasView;
  isPanning: boolean;
  isZooming: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  fit: () => void;
  centerOn: (gx: number, gy: number) => void;
  canvasProps: {
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void;
    onClickCapture: (event: ReactMouseEvent<HTMLDivElement>) => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
  };
};

/**
 * Manages Obsidian-style pan, cursor-centered wheel/pinch zoom, keyboard navigation,
 * initial/explicit fitting, resize centre preservation, and animated node centring.
 */
export function useCanvasView({
  canvasRef,
  layout,
  resetKey,
  onInteractionStart,
}: UseCanvasViewOptions): UseCanvasViewResult {
  const [view, setView] = useState<CanvasView>(DEFAULT_VIEW);
  const [isPanning, setIsPanning] = useState(false);
  const [isZooming, setIsZooming] = useState(false);

  const viewRef = useRef<CanvasView>(DEFAULT_VIEW);
  const sizeRef = useRef<CanvasSize>({ width: 0, height: 0 });
  const layoutRef = useRef(layout);
  const interactionRef = useRef(onInteractionStart);
  const needsInitialFitRef = useRef(true);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);
  const clickResetTimerRef = useRef<number | null>(null);
  const zoomIdleTimerRef = useRef<number | null>(null);
  const animRef = useRef<AnimationState | null>(null);
  const animFrameRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    layoutRef.current = layout;
    interactionRef.current = onInteractionStart;
  }, [layout, onInteractionStart]);

  const setViewImmediate = useCallback((next: CanvasView) => {
    viewRef.current = next;
    setView(next);
  }, []);

  const cancelAnimation = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    animRef.current = null;
  }, []);

  const animateTo = useCallback(
    (target: CanvasView) => {
      cancelAnimation();
      if (prefersReducedMotion()) {
        setViewImmediate(target);
        return;
      }
      const from = viewRef.current;
      if (from.tx === target.tx && from.ty === target.ty && from.k === target.k) return;
      const startTime = performance.now();
      animRef.current = { from, to: target, startTime };

      const tick = (now: number) => {
        const anim = animRef.current;
        if (!anim) return;
        const progress = clamp((now - anim.startTime) / TRANSITION_MS, 0, 1);
        const eased = easeOut(progress);
        setViewImmediate({
          tx: anim.from.tx + (anim.to.tx - anim.from.tx) * eased,
          ty: anim.from.ty + (anim.to.ty - anim.from.ty) * eased,
          k: anim.from.k + (anim.to.k - anim.from.k) * eased,
        });
        if (progress < 1) {
          animFrameRef.current = requestAnimationFrame(tick);
        } else {
          animFrameRef.current = null;
          animRef.current = null;
        }
      };

      animFrameRef.current = requestAnimationFrame(tick);
    },
    [cancelAnimation, setViewImmediate],
  );

  // Fit on mount / subject or mode change, and preserve view centre across resizes and panel toggles.
  useLayoutEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    cancelAnimation();
    needsInitialFitRef.current = true;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;

      const prev = sizeRef.current;
      sizeRef.current = { width, height };

      if (needsInitialFitRef.current) {
        setViewImmediate(computeFitView(layoutRef.current, { width, height }, INITIAL_MIN_SCALE));
        needsInitialFitRef.current = false;
        return;
      }

      if (prev.width > 0 && prev.height > 0) {
        const dx = (width - prev.width) / 2;
        const dy = (height - prev.height) / 2;
        if (dx === 0 && dy === 0) return;
        const current = viewRef.current;
        setViewImmediate({ k: current.k, tx: current.tx + dx, ty: current.ty + dy });
        if (animRef.current) {
          animRef.current = {
            ...animRef.current,
            from: { ...animRef.current.from, tx: animRef.current.from.tx + dx, ty: animRef.current.from.ty + dy },
            to: { ...animRef.current.to, tx: animRef.current.to.tx + dx, ty: animRef.current.to.ty + dy },
          };
        }
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, [canvasRef, resetKey, cancelAnimation, setViewImmediate]);

  // Non-passive wheel listener so mouse wheel & trackpad pinch zoom at the cursor without page scroll.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      if (!el) return;
      cancelAnimation();
      interactionRef.current?.();
      setIsZooming(true);
      if (zoomIdleTimerRef.current !== null) {
        window.clearTimeout(zoomIdleTimerRef.current);
      }
      zoomIdleTimerRef.current = window.setTimeout(() => {
        zoomIdleTimerRef.current = null;
        setIsZooming(false);
      }, ZOOM_IDLE_MS);

      const dy = normalizeWheelDelta(event);
      if (dy === 0) return;
      const rect = el.getBoundingClientRect();
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      const sensitivity = event.ctrlKey ? PINCH_ZOOM_SENSITIVITY : WHEEL_ZOOM_SENSITIVITY;
      const factor = Math.exp(-dy * sensitivity);
      setViewImmediate(zoomAroundPoint(viewRef.current, factor, cx, cy));
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
    };
  }, [canvasRef, cancelAnimation, setViewImmediate]);

  // Clear timers/animations on unmount.
  useEffect(() => {
    return () => {
      cancelAnimation();
      if (zoomIdleTimerRef.current !== null) window.clearTimeout(zoomIdleTimerRef.current);
      if (clickResetTimerRef.current !== null) window.clearTimeout(clickResetTimerRef.current);
    };
  }, [cancelAnimation]);

  const readCanvasSize = useCallback((): CanvasSize => {
    const el = canvasRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const size = { width: rect.width, height: rect.height };
        sizeRef.current = size;
        return size;
      }
    }
    return sizeRef.current;
  }, [canvasRef]);

  const zoomBy = useCallback(
    (factor: number) => {
      const size = readCanvasSize();
      const base = animRef.current?.to ?? viewRef.current;
      animateTo(zoomAroundPoint(base, factor, size.width / 2, size.height / 2));
    },
    [animateTo, readCanvasSize],
  );

  const zoomIn = useCallback(() => zoomBy(ZOOM_STEP_FACTOR), [zoomBy]);
  const zoomOut = useCallback(() => zoomBy(1 / ZOOM_STEP_FACTOR), [zoomBy]);

  const fit = useCallback(() => {
    const size = readCanvasSize();
    if (size.width <= 0 || size.height <= 0) return;
    animateTo(computeFitView(layoutRef.current, size, MIN_SCALE));
  }, [animateTo, readCanvasSize]);

  const centerOn = useCallback(
    (gx: number, gy: number) => {
      const size = readCanvasSize();
      if (size.width <= 0 || size.height <= 0) return;
      animateTo(centerOnPoint(viewRef.current, gx, gy, size));
    },
    [animateTo, readCanvasSize],
  );

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!event.isPrimary || event.button !== 0) return;
      if ((event.target as Element | null)?.closest("[data-canvas-ui]")) return;
      cancelAnimation();
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTx: viewRef.current.tx,
        startTy: viewRef.current.ty,
        moved: false,
      };
    },
    [cancelAnimation],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        setIsPanning(true);
        interactionRef.current?.();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture may fail if the pointer is no longer active.
        }
      }
      setViewImmediate({ k: viewRef.current.k, tx: drag.startTx + dx, ty: drag.startTy + dy });
    },
    [setViewImmediate],
  );

  const finishDrag = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    if (!drag.moved) return;

    suppressClickRef.current = true;
    setIsPanning(false);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors if pointer capture was already cleared.
    }
    if (clickResetTimerRef.current !== null) window.clearTimeout(clickResetTimerRef.current);
    clickResetTimerRef.current = window.setTimeout(() => {
      clickResetTimerRef.current = null;
      suppressClickRef.current = false;
    }, 0);
  }, []);

  const onClickCapture = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    if (clickResetTimerRef.current !== null) {
      window.clearTimeout(clickResetTimerRef.current);
      clickResetTimerRef.current = null;
    }
    event.stopPropagation();
    event.preventDefault();
  }, []);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const current = viewRef.current;
      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          cancelAnimation();
          setViewImmediate({ ...current, tx: current.tx + PAN_KEY_STEP_PX });
          break;
        case "ArrowRight":
          event.preventDefault();
          cancelAnimation();
          setViewImmediate({ ...current, tx: current.tx - PAN_KEY_STEP_PX });
          break;
        case "ArrowUp":
          event.preventDefault();
          cancelAnimation();
          setViewImmediate({ ...current, ty: current.ty + PAN_KEY_STEP_PX });
          break;
        case "ArrowDown":
          event.preventDefault();
          cancelAnimation();
          setViewImmediate({ ...current, ty: current.ty - PAN_KEY_STEP_PX });
          break;
        case "+":
        case "=":
          event.preventDefault();
          zoomIn();
          break;
        case "-":
        case "_":
          event.preventDefault();
          zoomOut();
          break;
        case "0":
          event.preventDefault();
          fit();
          break;
      }
    },
    [cancelAnimation, fit, setViewImmediate, zoomIn, zoomOut],
  );

  return {
    view,
    isPanning,
    isZooming,
    zoomIn,
    zoomOut,
    fit,
    centerOn,
    canvasProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onClickCapture,
      onKeyDown,
    },
  };
}
