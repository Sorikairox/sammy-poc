import type { ShopResponse } from "@sammy/contracts";

/** The CSS variables that turn the shared storefront into one particular shop. See styles.css. */
export function themeVariables({ palette, motion }: ShopResponse["theme"]): Record<string, string> {
  return {
    "--shop-background": palette.background,
    "--shop-surface": palette.surface,
    "--shop-text": palette.text,
    "--shop-muted": palette.mutedText,
    "--shop-primary": palette.primary,
    "--shop-on-primary": palette.onPrimary,
    "--shop-accent": palette.accent,
    "--shop-entrance": `entrance-${motion.entrance}`,
    "--shop-feedback": `feedback-${motion.feedback}`,
    "--shop-tempo": String(motion.tempo),
  };
}
