import type { Motion } from "@sammy/contracts";
import { type CSSProperties, type ReactNode, useState } from "react";
import { useShop } from "../gateways";

/** How many particles fly off the button. */
const PARTICLES: Record<Motion["addToCart"], number> = { splash: 7, sparks: 12, bounce: 0 };

interface Props {
  label: string;
  className: string;
  onPress(): void;
  children: ReactNode;
}

/** A button that plays the shop's own add-to-cart animation on every press. */
export function AddToCartButton({ label, className, onPress, children }: Props) {
  const { addToCart } = useShop().theme.motion;
  const [presses, setPresses] = useState(0);
  const count = PARTICLES[addToCart];

  return (
    <button
      type="button"
      className={`relative ${className}`}
      aria-label={label}
      onClick={() => {
        setPresses(presses + 1);
        onPress();
      }}
    >
      {/* A new key restarts the animation. */}
      <span key={`icon-${presses}`} className={presses > 0 ? `press-icon press-icon-${addToCart}` : "press-icon"}>
        {children}
      </span>
      {presses > 0 && (
        <span key={presses} className={`press press-${addToCart}`} aria-hidden="true">
          {Array.from({ length: count }, (_, index) => (
            <i
              key={index}
              style={
                { "--angle": `${(index * 360) / count + 12}deg`, "--reach": `${index % 2 ? -34 : -48}px` } as CSSProperties
              }
            />
          ))}
        </span>
      )}
    </button>
  );
}
