// Generates assets/animations/*.riv. Run: node --experimental-strip-types tools/rive-gen/src/index.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { backboard, ViewModels } from "./builder.ts";
import { writeRiv } from "./riv-writer.ts";
import { pageLoader, refresh, spinner } from "./scenes.ts";

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../../assets/animations");
mkdirSync(outDir, { recursive: true });

const viewModels = new ViewModels();
const artboards = [spinner(viewModels), pageLoader(viewModels), refresh(viewModels)];
// View models must come before the artboards that reference them.
const bytes = writeRiv([
  backboard(),
  ...viewModels.toObjects(),
  ...artboards.flatMap((a) => a.toObjects()),
]);
writeFileSync(resolve(outDir, "coffee-loaders.riv"), bytes);
console.log(`coffee-loaders.riv: ${bytes.length} bytes, artboards: Spinner, PageLoader, Refresh`);
