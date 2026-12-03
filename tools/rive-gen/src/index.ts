// Generates assets/animations/*.riv. Run: node --experimental-strip-types tools/rive-gen/src/index.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { backboard } from "./builder.ts";
import { writeRiv } from "./riv-writer.ts";
import { pageLoader, refresh, spinner } from "./scenes.ts";

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../../assets/animations");
mkdirSync(outDir, { recursive: true });

const artboards = [spinner(), pageLoader(), refresh()];
const bytes = writeRiv([backboard(), ...artboards.flatMap((a) => a.toObjects())]);
writeFileSync(resolve(outDir, "coffee-loaders.riv"), bytes);
console.log(`coffee-loaders.riv: ${bytes.length} bytes, artboards: Spinner, PageLoader, Refresh`);
