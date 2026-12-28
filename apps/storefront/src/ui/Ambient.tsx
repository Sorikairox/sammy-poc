import type { Motion } from "@sammy/contracts";
import type { CSSProperties } from "react";

/** Spread evenly but irregularly, and the same on every render. */
const particles = Array.from({ length: 18 }, (_, index) => {
  const scatter = (step: number) => (index * step) % 1;
  return {
    "--x": scatter(0.618) * 100,
    "--size": scatter(0.414),
    "--delay": scatter(0.732),
    "--pace": scatter(0.236),
  } as CSSProperties;
});

export function Ambient({ scene }: { scene: Motion["ambient"] }) {
  if (scene === "none") return null;
  return (
    <div className={`ambient ambient-${scene}`} aria-hidden="true">
      {particles.map((style, index) => (
        <i key={index} style={style} />
      ))}
    </div>
  );
}
