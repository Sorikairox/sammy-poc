# Current plan: coffee-brewing animations

## Requirements
- Runs in the PWA on desktop and mobile browsers (incl. iOS Safari), smooth on mid-range phones.
- Reflects real order progress: animation state follows the preparation status (`received → grinding → brewing → ready`).
- Small payload, cacheable by the service worker.
- Driven from TypeScript; the status → animation mapping is testable without rendering.

## Options considered

| Option | Designer-friendly | State-driven | Payload | Notes |
|---|---|---|---|---|
| **Rive** | Yes (Rive editor) | **Yes — built-in state machines** | WASM runtime (`@rive-app/canvas-lite`: ~350 KB gzipped, cached) + tiny `.riv` files | `@rive-app/react-canvas`. Best for rich, reactive scenes. |
| Lottie / dotLottie | Yes (After Effects, LottieFiles) | Limited (segments; dotLottie state machines are newer) | Player + JSON (JSON can get large) | Huge library of ready-made coffee animations. |
| SVG + CSS / Motion (Framer Motion) | No (developer-built) | Yes, in React state | Smallest | Full control, accessible, but every scene is hand-coded. |

## Recommendation: Rive for brewing scenes, Motion for UI

1. **Author in Rive** one file per scene, e.g. `brew.riv`, with a state machine `Brew` driven by a view model `Brew` (Rive data binding; state machine inputs are deprecated):
   - `step` (number: 0 received, 1 grinding, 2 brewing, 3 ready)
   - `drink` (number: espresso / latte / filter… changes cup & liquid color)
   - `tap` (trigger: small reaction when the user taps the cup)
   These view model and property names are the contract between design and code.
2. **`apps/web/features/brew-animation/`**:
   - `brew-steps.ts` — `BrewStep`, input name constants, `mapPrepStatusToStep(status)`; unit-tested with Vitest
   - `BrewAnimation.tsx` — `<BrewAnimation status="brewing" drink="latte" />` using `useRive` (with `autoBind`) and the view model instance API
3. **Data flow:** API prep status → `mapPrepStatusToStep` → view model property. Rive handles transitions and loops, so components never hard-code timings.
4. **Performance:**
   - use the `canvas-lite` runtime (`@rive-app/react-canvas-lite`): 859 KB wasm, ~350 KB gzipped, vs ~940 KB gzipped for the full `canvas` build. It has no text or audio, which these scenes don't need.
   - lazy-load the Rive runtime (dynamic import) only on screens that show a scene
   - precache `.riv` files and the WASM in the service worker
   - pause when the tab is hidden (`visibilitychange`) or the canvas is off-screen
5. **Accessibility:** respect `prefers-reduced-motion` with a static frame, and always show a text status next to the animation (`aria-live` for status changes).

Use Motion (Framer Motion) or CSS transitions for UI micro-interactions (buttons, add-to-cart, sheets), not for brewing scenes.

If the Rive runtime size turns out too heavy for the first load, fall back to hand-built SVG + Motion for the order tracking scene; the `BrewAnimation` props API stays the same.

## Done: placeholder loaders
`assets/animations/coffee-loaders.riv` (8.8 KB, 3.5 KB gzipped) holds three artboards, generated from TypeScript by `tools/rive-gen` (see its README for the contract):
- `Spinner`: inline loader, loops
- `PageLoader`: cup filling with steam, loops
- `Refresh`: pull-to-refresh, driven by the `Refresh` view model: `pull` (number 0–100), `refreshing` (boolean)

These are placeholders, and they were checked with `@rive-app/canvas-lite` 2.50.0 and the data binding API (`autoBind: true`, `viewModelInstance.number("pull")`). Final art should come from the Rive editor and keep the same names.

## Done: showcase page
`apps/web` uses the loaders through `@rive-app/react-canvas-lite`. The wasm and `.riv` are copied into `public/rive` at build time (`scripts/copy-assets.ts`) and served by the site, not by a CDN. Components live in `apps/web/src/rive/`: `LoopAnimation` (Spinner, PageLoader) and `PullToRefresh`.

## Steps
- [ ] Set up monorepo skeleton (pnpm + Turborepo) with `apps/web` (Next.js PWA)
- [ ] Prototype a placeholder `brew.riv` (free Rive editor) with the `Brew` state machine and inputs above
- [ ] Implement `mapPrepStatusToStep` + tests
- [ ] `BrewAnimation` component + demo page cycling through steps
- [ ] Lazy loading, service worker precache, pause when hidden
- [ ] Reduced-motion fallback and text status
- [ ] Check on iOS Safari and Android Chrome, installed and in-browser
- [ ] Hand off to designer for final art, keeping input names stable

## Open questions
- Who designs the final art (in-house vs. freelance Rive animator)?
- Scenes needed beyond order tracking (splash screen, empty cart, add-to-cart feedback)?
- Real-time updates: polling vs. SSE for prep status.
