import { useTranslation } from "react-i18next"
import type ja from "../i18n/ja"

type KeysOf<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${KeysOf<T[K]>}`
}[keyof T & string]

export type TextKey = KeysOf<(typeof ja)["shop"]>
export type Translate = (key: TextKey, values?: Record<string, string | number>) => string

/** Our own wording, in the language chosen in the profile. `locale` is for dates and amounts. */
export function useText(): { t: Translate; locale: string } {
  const { t, i18n } = useTranslation("shop")
  return {
    t: t as unknown as Translate,
    // British English for its 24-hour clock, as in Japan.
    locale: i18n.language === "ja" ? "ja-JP" : "en-GB",
  }
}
