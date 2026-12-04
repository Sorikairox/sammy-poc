"use client";

import { RuntimeLoader } from "@rive-app/react-canvas-lite";

// Serve the runtime ourselves instead of letting Rive fetch it from a CDN.
// Both files are copied into public/rive by scripts/copy-assets.ts.
RuntimeLoader.setWasmUrl("/rive/rive.wasm");

export const RIVE_SRC = "/rive/coffee-loaders.riv";
