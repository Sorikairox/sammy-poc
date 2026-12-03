# Current plan: coffee-brewing animations

## Requirements
- Same animations on **web** and **mobile** (iOS/Android), authored once.
- Reflect real order progress: animation state follows the preparation status (`received → grinding → brewing → ready`).
- Smooth, small payloads, runs at 60 fps on mid-range phones.
- Driven from TypeScript, testable without rendering.

## Options considered

| Option | Author once? | Interactive / state-driven | Notes |
|---|---|---|---|
| **Rive** | Yes (Rive editor) | **Yes — built-in state machines** | Runtimes for web (`@rive-app/react-canvas`) and RN (`rive-react-native`). Tiny `.riv` files. |
| Lottie / dotLottie | Yes (After Effects or LottieFiles) | Limited (segments, dotLottie state machines are newer) | Huge ecosystem, designers know it. `lottie-react` / `lottie-react-native`. |
| Code (Framer Motion + Reanimated/Skia) | **No** — two implementations | Yes | Full control, but doubles the work and drifts between platforms. |
| CSS / SVG only | No (web only) | Partial | Fine for micro-interactions, not for mobile parity. |

## Recommendation: Rive + a shared state package

1. **Author in Rive** one file per scene, e.g. `brew.riv`, with a state machine `Brew` and inputs:
   - `step` (number: 0 received, 1 grinding, 2 brewing, 3 ready)
   - `drink` (number: espresso / latte / filter… changes cup & liquid color)
   - `tap` (trigger: small reaction when user taps the cup)
2. **`packages/brew-animations`** (pure TS, no UI):
   - ships the `.riv` assets
   - exports `BrewStep`, `mapPrepStatusToStep(status)`, input names as constants, and the asset reference
   - unit-tested with Vitest
3. **Thin platform wrappers** with an identical props API `<BrewAnimation status="brewing" drink="latte" />`:
   - web: `apps/web/components/BrewAnimation.tsx` using `useRive` + `useStateMachineInput`
   - mobile: `apps/mobile/components/BrewAnimation.tsx` using `rive-react-native` ref + `setInputState`
4. **Data flow:** API prep status → `mapPrepStatusToStep` → state machine input. The Rive state machine handles transitions/loops, so the UI never hard-codes timings.
5. **Fallbacks:** respect reduced-motion settings (`prefers-reduced-motion` / `AccessibilityInfo.isReduceMotionEnabled`) by showing a static frame + text status.

Use plain code animations (Framer Motion / Reanimated) only for UI micro-interactions (buttons, sheets), not for the brewing scenes.

## Steps
- [ ] Set up monorepo skeleton (pnpm + Turborepo) with `packages/brew-animations`
- [ ] Prototype a placeholder `brew.riv` (free Rive editor) with the `Brew` state machine and inputs above
- [ ] Implement `mapPrepStatusToStep` + tests
- [ ] Web wrapper + demo page cycling through steps
- [ ] Mobile wrapper (Expo dev build — Rive needs native code, not Expo Go) + demo screen
- [ ] Reduced-motion fallback on both
- [ ] Hand off to designer for final art, keeping input names stable as the contract

## Open questions
- Who designs the final art (in-house vs. freelance Rive animator)?
- Scenes needed beyond order tracking (splash screen, empty cart, add-to-cart feedback)?
- Real-time updates: polling vs. SSE for prep status.
