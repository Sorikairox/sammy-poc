import { DomainError } from "../../shared/domain-error.js";

export interface Palette {
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  primary: string;
  onPrimary: string;
  accent: string;
}

export interface Motion {
  entrance: "fade" | "rise" | "pop" | "unfold";
  loading: "cup" | "flame" | "dots";
  addToCart: "splash" | "sparks" | "bounce";
  ambient: "none" | "steam" | "embers" | "petals";
  tempo: number;
}

export interface Theme {
  palette: Palette;
  motion: Motion;
}

/** Text and background pairs the storefront actually renders. */
const READABLE_PAIRS: [text: keyof Palette, on: keyof Palette][] = [
  ["text", "background"],
  ["text", "surface"],
  ["mutedText", "background"],
  ["mutedText", "surface"],
  ["onPrimary", "primary"],
];

/** WCAG AA for body text. */
const MIN_CONTRAST = 4.5;

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Shops choose any colors they like, as long as buyers can read the result. */
export function assertValidTheme({ palette, motion }: Theme): void {
  for (const [role, color] of Object.entries(palette)) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) {
      throw new DomainError("invalid", `"${role}" must be a #rrggbb color, got "${color}"`);
    }
  }
  for (const [text, on] of READABLE_PAIRS) {
    const ratio = contrast(palette[text], palette[on]);
    if (ratio < MIN_CONTRAST) {
      throw new DomainError(
        "invalid",
        `"${text}" on "${on}" is hard to read: contrast is ${ratio.toFixed(1)}, it needs ${MIN_CONTRAST}`,
      );
    }
  }
  if (!(motion.tempo >= 0.5 && motion.tempo <= 2)) {
    throw new DomainError("invalid", "Animation tempo must be between 0.5 and 2");
  }
}
