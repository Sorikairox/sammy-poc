"use client";

import { Fit, Layout, useRive, type ViewModelInstanceBoolean, type ViewModelInstanceNumber } from "@rive-app/react-canvas-lite";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { RIVE_SRC } from "./runtime";

/** Finger travel (after resistance) that counts as a full pull. */
const THRESHOLD = 88;
const MAX_OFFSET = 130;

interface Props {
  onRefresh: () => Promise<void>;
  /** Increment to run a refresh without a gesture (e.g. a desktop button). */
  refreshSignal: number;
  children: ReactNode;
}

/**
 * Pull-to-refresh driven by the Rive "Refresh" artboard.
 * The gesture writes the view model's `pull` (0–100) and `refreshing` properties.
 */
export function PullToRefresh({ onRefresh, refreshSignal, children }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const pullProp = useRef<ViewModelInstanceNumber | null>(null);
  const refreshingProp = useRef<ViewModelInstanceBoolean | null>(null);

  const { rive, RiveComponent } = useRive({
    src: RIVE_SRC,
    artboard: "Refresh",
    stateMachine: "Refresh",
    autoplay: true,
    autoBind: true,
    layout: new Layout({ fit: Fit.Contain }),
  });

  useEffect(() => {
    const vm = rive?.viewModelInstance;
    pullProp.current = vm?.number("pull") ?? null;
    refreshingProp.current = vm?.boolean("refreshing") ?? null;
  }, [rive]);

  const setPull = (px: number) => {
    if (pullProp.current) pullProp.current.value = Math.min(100, (px / THRESHOLD) * 100);
  };

  const runRefresh = useCallback(async () => {
    setRefreshing(true);
    setOffset(THRESHOLD);
    setPull(THRESHOLD);
    if (refreshingProp.current) refreshingProp.current.value = true;
    try {
      await onRefresh();
    } finally {
      if (refreshingProp.current) refreshingProp.current.value = false;
      setRefreshing(false);
      setOffset(0);
      // Let the indicator slide away before the arc empties.
      window.setTimeout(() => setPull(0), 250);
    }
  }, [onRefresh]);

  // Refresh requested by a button.
  const lastSignal = useRef(refreshSignal);
  useEffect(() => {
    if (refreshSignal !== lastSignal.current && !refreshing) void runRefresh();
    lastSignal.current = refreshSignal;
  }, [refreshSignal, refreshing, runRefresh]);

  // Touch gesture. Non-passive so we can stop the page from scrolling while pulling.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let startY: number | null = null;
    let current = 0;

    const onStart = (e: TouchEvent) => {
      if (refreshing || window.scrollY > 0) return;
      startY = e.touches[0].clientY;
      current = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (startY === null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0) {
        if (current > 0) {
          current = 0;
          setOffset(0);
          setPull(0);
        }
        return;
      }
      e.preventDefault();
      current = Math.min(MAX_OFFSET, dy * 0.5);
      setDragging(true);
      setOffset(current);
      setPull(current);
    };
    const onEnd = () => {
      if (startY === null) return;
      startY = null;
      setDragging(false);
      if (current >= THRESHOLD) {
        void runRefresh();
      } else {
        setOffset(0);
        setPull(0);
      }
    };

    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [refreshing, runRefresh]);

  const transition = dragging ? "none" : "transform 280ms cubic-bezier(0.2, 0.8, 0.2, 1), height 280ms cubic-bezier(0.2, 0.8, 0.2, 1)";

  return (
    <div ref={containerRef} className="ptr">
      <div className="ptr-indicator" style={{ height: offset, transition }} aria-hidden={offset === 0}>
        <RiveComponent className="ptr-canvas" role="img" aria-label={refreshing ? "Refreshing" : "Pull to refresh"} />
      </div>
      <p className="visually-hidden" aria-live="polite">
        {refreshing ? "Refreshing the menu" : ""}
      </p>
      {children}
    </div>
  );
}
