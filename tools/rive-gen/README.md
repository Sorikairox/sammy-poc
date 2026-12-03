# rive-gen

Writes `assets/animations/coffee-loaders.riv` straight from TypeScript, using the Rive runtime binary format (v7). These are placeholder animations. A designer can replace them later with files made in the Rive editor.

```sh
npm run build   # needs Node 22.6+
```

- `src/keys.ts`: type and property keys, taken from `rive-runtime/include/rive/generated`
- `src/riv-writer.ts`: binary writer
- `src/builder.ts`: artboards, shapes, keyframed animations, state machines
- `src/scenes.ts`: the three animations

The format rules this relies on:

- Objects declared first are drawn on top.
- Ids are indices in stream order.
- Eased segments are baked into linear keyframes.

## Contract used by the app

| Artboard | State machine | Inputs |
|---|---|---|
| `Spinner` | `Spinner` | none |
| `PageLoader` | `Loader` | none |
| `Refresh` | `Refresh` | `pull` (number 0–100), `refreshing` (bool) |
