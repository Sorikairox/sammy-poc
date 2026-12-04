// Copies the Rive animation file and the Rive runtime wasm into public/rive,
// so the app serves them itself (no CDN fetch, cacheable by the PWA).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "public/rive");
mkdirSync(out, { recursive: true });

copyFileSync(
  resolve(root, "../../assets/animations/coffee-loaders.riv"),
  resolve(out, "coffee-loaders.riv"),
);
copyFileSync(
  resolve(root, "node_modules/@rive-app/canvas-lite/rive.wasm"),
  resolve(out, "rive.wasm"),
);
console.log("Copied coffee-loaders.riv and rive.wasm to public/rive");
