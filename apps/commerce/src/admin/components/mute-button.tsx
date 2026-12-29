import { clx } from "@medusajs/ui"
import { useText } from "../lib/text"

/** Green while new orders ring, red while muted. The icon and the word say it too. */
export const MuteButton = ({
  isOn,
  onChange,
}: {
  isOn: boolean
  onChange: (on: boolean) => void
}) => {
  const { t } = useText()
  const state = t(isOn ? "counter.soundOn" : "counter.muted")

  return (
    <button
      type="button"
      aria-label={`${t("counter.chime")}: ${state}`}
      title={t(isOn ? "counter.mute" : "counter.unmute")}
      onClick={() => onChange(!isOn)}
      className={clx(
        "txt-compact-small-plus flex h-8 min-w-28 items-center justify-center gap-x-1.5 whitespace-nowrap rounded-md border px-3",
        "focus-visible:shadow-borders-focus outline-none transition-colors",
        isOn
          ? "bg-ui-tag-green-bg border-ui-tag-green-border text-ui-tag-green-text hover:bg-ui-tag-green-bg-hover"
          : "bg-ui-tag-red-bg border-ui-tag-red-border text-ui-tag-red-text hover:bg-ui-tag-red-bg-hover"
      )}
    >
      {/* Medusa's icons have no speaker. */}
      <svg
        viewBox="0 0 16 16"
        className="size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 6h2.5L8 3v10l-3.5-3H2z" fill="currentColor" />
        <path d={isOn ? "M10.5 6a3 3 0 0 1 0 4M12.5 4a6 6 0 0 1 0 8" : "M10.5 6l4 4M14.5 6l-4 4"} />
      </svg>
      {state}
    </button>
  )
}
