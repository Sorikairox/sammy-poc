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
- View models come before artboards. A data-bound value is a bindable property followed by a `DataBindContext` whose `sourcePathIds` is varuint `[viewModelIndex, propertyIndex]`. A view-model blend state follows its bindable property.

## Contract used by the app

| Artboard | State machine | View model (data binding) |
|---|---|---|
| `Spinner` | `Spinner` | none |
| `PageLoader` | `Loader` | none |
| `Refresh` | `Refresh` | `Refresh`: `pull` (number 0–100), `refreshing` (boolean) |

The state machines use view model properties, not state machine inputs, which the runtime now reports as deprecated. Example with `@rive-app/canvas-lite`:

```ts
const r = new Rive({ src, canvas, artboard: "Refresh", stateMachine: "Refresh", autoBind: true });
// After onLoad:
const vm = r.viewModelInstance!;
vm.number("pull")!.value = 60;
vm.boolean("refreshing")!.value = true;
```
