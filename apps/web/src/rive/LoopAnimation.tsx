"use client";

import { Fit, Layout, useRive } from "@rive-app/react-canvas-lite";
import { RIVE_SRC } from "./runtime";
import { useReducedMotion } from "./useReducedMotion";

type LoopArtboard = { artboard: "Spinner"; stateMachine: "Spinner" } | { artboard: "PageLoader"; stateMachine: "Loader" };

/** Plays one of the looping artboards. Shows the first frame when reduced motion is on. */
export function LoopAnimation({
  artboard,
  stateMachine,
  label,
  className,
}: LoopArtboard & { label: string; className?: string }) {
  const reducedMotion = useReducedMotion();
  const { RiveComponent } = useRive({
    src: RIVE_SRC,
    artboard,
    stateMachine,
    autoplay: !reducedMotion,
    layout: new Layout({ fit: Fit.Contain }),
  });
  return <RiveComponent className={className} role="img" aria-label={label} />;
}

export function Spinner({ className, label = "Loading" }: { className?: string; label?: string }) {
  return <LoopAnimation artboard="Spinner" stateMachine="Spinner" label={label} className={className} />;
}

export function PageLoaderAnimation({ className }: { className?: string }) {
  return (
    <LoopAnimation
      artboard="PageLoader"
      stateMachine="Loader"
      label="Coffee pouring into a cup"
      className={className}
    />
  );
}
