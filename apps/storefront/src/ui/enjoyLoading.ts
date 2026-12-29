import { useEffect, useState } from "react";

/** Long enough to enjoy the shop's animation. */
export const LOADING_MS = 3000;

/**
 * Whether to show the loading animation. Data that is there already needs none.
 * Otherwise it plays for at least `LOADING_MS`, except for people who asked for
 * less motion: they would only be waiting.
 */
export function useEnjoyedLoading(isPending: boolean): boolean {
  const [isPlaying, setPlaying] = useState(
    () => isPending && !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => setPlaying(false), LOADING_MS);
    return () => clearTimeout(timer);
  }, [isPlaying]);
  return isPending || isPlaying;
}
