import type { Motion } from "@sammy/contracts";
import { type ComponentType, type CSSProperties, useId } from "react";
import { useShop } from "../gateways";

/** A new loading animation: add its name to the contract, then its drawing here. */
const LOADERS: Record<Motion["loading"], ComponentType> = { cup: Cup, flame: Flame, dots: Dots };

const order = (index: number) => ({ "--order": index }) as CSSProperties;

/** The shop's own loading animation. `size` is a Tailwind size class. */
export function Loader({ label, size = "size-24" }: { label: string; size?: string }) {
  const { loading } = useShop().theme.motion;
  const Drawing = LOADERS[loading];
  return (
    <output className={`loader loader-${loading} inline-flex ${size}`}>
      <span className="sr-only">{label}</span>
      <Drawing />
    </output>
  );
}

export function PageLoader({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-16">
      <Loader label={label} />
    </div>
  );
}

function Cup() {
  const inside = useId();
  return (
    <svg viewBox="0 0 64 64" className="size-full" fill="none" aria-hidden="true">
      <clipPath id={inside}>
        <path d="M12 26h34v14a14 14 0 0 1-14 14h-6a14 14 0 0 1-14-14z" />
      </clipPath>
      <g clipPath={`url(#${inside})`}>
        <g className="level" fill="var(--shop-accent)">
          <path className="wave" d="M8 32q4-4 8 0t8 0 8 0 8 0 8 0 8 0 8 0v28H8z" />
        </g>
      </g>
      <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 26h34v14a14 14 0 0 1-14 14h-6a14 14 0 0 1-14-14zM46 30h4a6 6 0 0 1 0 13h-4M8 60h42" />
        <path className="steam" d="M22 18q-4-4 0-7t0-7M35 18q-4-4 0-7t0-7" />
      </g>
    </svg>
  );
}

function Flame() {
  return (
    <svg viewBox="0 0 64 64" className="size-full" aria-hidden="true">
      <path style={order(0)} fill="var(--shop-primary)" d="M32 4c3 13 18 19 18 36a18 18 0 0 1-36 0c0-9 5-13 8-20 3 3 4 6 5 9 4-7 6-15 5-25z" />
      <path style={order(1)} fill="var(--shop-accent)" d="M33 28c1 8 9 11 9 20a10 10 0 0 1-20 0c0-5 3-8 5-12 1 2 2 3 3 5 2-4 3-8 3-13z" />
    </svg>
  );
}

function Dots() {
  return (
    <svg viewBox="0 0 64 64" className="size-full" fill="currentColor" aria-hidden="true">
      {[12, 32, 52].map((x, index) => (
        <circle key={x} style={order(index)} cx={x} cy="34" r="6" />
      ))}
    </svg>
  );
}
