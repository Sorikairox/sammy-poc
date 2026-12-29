import { useCallback, useEffect, useRef, useState } from "react"

const MUTED_KEY = "sammy:counter-muted"

const SOUND_KEY = "sammy:counter-sound"

type Note = { at: number; hertz: number; length?: number }
type Sound = { wave: OscillatorType; volume: number; notes: Note[] }

/**
 * Each is repeated or long enough to be heard over a coffee machine. To add one,
 * add its name to `counter.sounds` in the translations too.
 */
const SOUNDS = {
  bell: {
    wave: "triangle",
    volume: 0.5,
    notes: [
      { at: 0, hertz: 1047 },
      { at: 0.2, hertz: 1319 },
      { at: 0.8, hertz: 1047 },
      { at: 1, hertz: 1319 },
    ],
  },
  doorbell: {
    wave: "sine",
    volume: 0.7,
    notes: [
      { at: 0, hertz: 659, length: 1 },
      { at: 0.5, hertz: 523, length: 1.4 },
    ],
  },
  melody: {
    wave: "triangle",
    volume: 0.5,
    notes: [
      { at: 0, hertz: 784, length: 0.4 },
      { at: 0.18, hertz: 1047, length: 0.4 },
      { at: 0.36, hertz: 1319, length: 0.4 },
      { at: 0.54, hertz: 1568, length: 0.9 },
    ],
  },
  wood: {
    wave: "sine",
    volume: 0.8,
    notes: [0, 0.15, 0.3, 0.9, 1.05, 1.2].map((at) => ({ at, hertz: 880, length: 0.14 })),
  },
  // Square waves are much louder to the ear.
  alarm: {
    wave: "square",
    volume: 0.25,
    notes: [0, 0.16, 0.32, 0.9, 1.06, 1.22].map((at) => ({ at, hertz: 1760, length: 0.13 })),
  },
} satisfies Record<string, Sound>

export type SoundName = keyof typeof SOUNDS
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[]

function storedSound(): SoundName {
  const stored = localStorage.getItem(SOUND_KEY)
  return SOUND_NAMES.find((name) => name === stored) ?? "bell"
}

/** Returns what to disconnect to silence it. */
function ring(audio: AudioContext, name: SoundName): AudioNode {
  const { wave, volume, notes }: Sound = SOUNDS[name]
  const output = audio.createGain()
  output.connect(audio.destination)
  for (const { at, hertz, length = 0.6 } of notes) {
    const start = audio.currentTime + at
    const tone = audio.createOscillator()
    const loudness = audio.createGain()
    tone.type = wave
    tone.frequency.value = hertz
    loudness.gain.setValueAtTime(0.0001, start)
    loudness.gain.exponentialRampToValueAtTime(volume, start + 0.01)
    loudness.gain.exponentialRampToValueAtTime(0.0001, start + length)
    tone.connect(loudness).connect(output)
    tone.start(start)
    tone.stop(start + length)
  }
  return output
}

/**
 * A sound for the counter. This device remembers which one, and whether it is on. Browsers
 * allow no sound before someone touches the page: `isBlocked` tells, so that
 * staff don't wait for a sound that can't come.
 */
export function useChime() {
  const [isOn, setIsOn] = useState(() => localStorage.getItem(MUTED_KEY) === null)
  const [sound, setSound] = useState(storedSound)
  const [isBlocked, setIsBlocked] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const playing = useRef<AudioNode | null>(null)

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
      playing.current?.disconnect()
      playing.current = ring(audio.current, sound)
    }
  }, [isOn, sound])

  /** Lets staff hear it, and check the device's volume. */
  const preview = (name: SoundName) => {
    const context = audio.current
    void context?.resume().then(() => {
      // Going through the list quickly must not play them on top of each other.
      playing.current?.disconnect()
      playing.current = ring(context, name)
    })
  }

  const choose = (name: SoundName) => {
    setSound(name)
    localStorage.setItem(SOUND_KEY, name)
    preview(name)
  }

  const turn = (on: boolean) => {
    setIsOn(on)
    if (on) {
      localStorage.removeItem(MUTED_KEY)
      preview(sound)
    } else {
      localStorage.setItem(MUTED_KEY, "1")
    }
  }

  return { isOn, isBlocked: isOn && isBlocked, sound, play, turn, choose }
}
