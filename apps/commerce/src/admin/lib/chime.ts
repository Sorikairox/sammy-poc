import { useCallback, useEffect, useRef, useState } from "react"

const MUTED_KEY = "sammy:counter-muted"

/** Two bell notes, twice: enough to be heard over a coffee machine. */
const NOTES = [
  { at: 0, hertz: 1047 },
  { at: 0.2, hertz: 1319 },
  { at: 0.8, hertz: 1047 },
  { at: 1, hertz: 1319 },
]

function ring(audio: AudioContext) {
  for (const { at, hertz } of NOTES) {
    const start = audio.currentTime + at
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.type = "triangle"
    tone.frequency.value = hertz
    volume.gain.setValueAtTime(0.0001, start)
    volume.gain.exponentialRampToValueAtTime(0.5, start + 0.01)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.6)
    tone.connect(volume).connect(audio.destination)
    tone.start(start)
    tone.stop(start + 0.6)
  }
}

/**
 * A sound for the counter, with a switch that this device remembers. Browsers
 * allow no sound before someone touches the page: `isBlocked` tells, so that
 * staff don't wait for a sound that can't come.
 */
export function useChime() {
  const [isOn, setIsOn] = useState(() => localStorage.getItem(MUTED_KEY) === null)
  const [isBlocked, setIsBlocked] = useState(false)
  const audio = useRef<AudioContext | null>(null)

  useEffect(() => {
    const context = new AudioContext()
    audio.current = context
    const check = () => setIsBlocked(context.state !== "running")
    const unlock = () => {
      if (context.state !== "running") {
        void context.resume().then(check, check)
      }
    }
    // Starting takes a moment, even when it is allowed.
    const timer = setTimeout(check, 500)
    context.addEventListener("statechange", check)
    // Kept for as long as the page is open: tablets stop the sound again when they sleep.
    window.addEventListener("click", unlock)
    window.addEventListener("keydown", unlock)
    return () => {
      clearTimeout(timer)
      context.removeEventListener("statechange", check)
      window.removeEventListener("click", unlock)
      window.removeEventListener("keydown", unlock)
      void context.close()
    }
  }, [])

  const play = useCallback(() => {
    if (isOn && audio.current?.state === "running") {
      ring(audio.current)
    }
  }, [isOn])

  const turn = (on: boolean) => {
    setIsOn(on)
    if (on) {
      localStorage.removeItem(MUTED_KEY)
      // Lets staff hear it, and check the device's volume.
      const context = audio.current
      void context?.resume().then(() => ring(context))
    } else {
      localStorage.setItem(MUTED_KEY, "1")
    }
  }

  return { isOn, isBlocked: isOn && isBlocked, play, turn }
}
