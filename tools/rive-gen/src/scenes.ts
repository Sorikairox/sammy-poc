// Coffee-themed loading animations: Spinner, PageLoader, Refresh.
// Each artboard ships a state machine (the runtime contract for the app).

import { ArtboardBuilder, ViewModels, type Ref } from "./builder.ts";

export const palette = {
  espresso: 0xff3b2416,
  coffee: 0xff6f4e37,
  crema: 0xffc69c6d,
  cremaSoft: 0x40c69c6d,
  foam: 0xfffff8ee,
  steam: 0xffd9cbb8,
};

const TAU = Math.PI * 2;

/** Coffee bean: oval body + curved crease, grouped under a Node. */
function bean(ab: ArtboardBuilder, x: number, y: number, size: number, parent: Ref<any>) {
  const node = ab.add("Node", { name: "Bean", x, y, rotation: Math.PI / 6 }, parent);
  const crease = ab.add("Shape", { name: "Bean crease", x: -size * 0.1 }, node);
  ab.add("Ellipse", { width: size * 0.36, height: size * 0.8 }, crease);
  const s = ab.stroke(crease, palette.crema, Math.max(2, size * 0.08));
  ab.add("TrimPath", { start: 0, end: 0.5, offset: 0, modeValue: 1 }, s);
  const body = ab.add("Shape", { name: "Bean body" }, node);
  ab.add("Ellipse", { width: size * 0.76, height: size }, body);
  ab.fill(body, palette.espresso);
  return node;
}

/** Ring track + trimmed arc. Returns the arc shape and its trim path. */
function ring(ab: ArtboardBuilder, cx: number, cy: number, d: number, thickness: number) {
  const arc = ab.add("Shape", { name: "Arc", x: cx, y: cy, rotation: -Math.PI / 2 }, ab.root);
  ab.add("Ellipse", { width: d, height: d }, arc);
  const stroke = ab.stroke(arc, palette.coffee, thickness);
  const trim = ab.add("TrimPath", { start: 0, end: 0.05, offset: 0, modeValue: 1 }, stroke);
  const track = ab.add("Shape", { name: "Track", x: cx, y: cy }, ab.root);
  ab.add("Ellipse", { width: d, height: d }, track);
  ab.stroke(track, palette.cremaSoft, thickness);
  return { arc, trim };
}

export function spinner(viewModels: ViewModels): ArtboardBuilder {
  const ab = new ArtboardBuilder("Spinner", 128, 128, { viewModels });
  const { arc, trim } = ring(ab, 64, 64, 84, 9);
  const b = bean(ab, 64, 64, 34, ab.root);

  const F = 90; // 1.5s loop
  ab.animation({ name: "spin", durationFrames: F, loop: "loop" })
    // Material-style chase: head runs ahead, then tail catches up.
    .key(trim, "end", [[0, 0.03, "easeInOut"], [F / 2, 0.78], [F, 0.78]])
    .key(trim, "start", [[0, 0], [F / 2, 0, "easeInOut"], [F, 0.75]])
    // Offset makes start+offset land on a whole turn at the loop point.
    .key(trim, "offset", [[0, 0], [F, 0.25]])
    .key(arc, "rotation", [[0, -Math.PI / 2], [F, -Math.PI / 2 + TAU]])
    // Bean breathes and wobbles.
    .key(b, "scaleX", [[0, 1, "easeInOut"], [F / 2, 0.86, "easeInOut"], [F, 1]])
    .key(b, "scaleY", [[0, 1, "easeInOut"], [F / 2, 0.86, "easeInOut"], [F, 1]])
    .key(b, "rotation", [[0, Math.PI / 6, "easeInOut"], [F / 2, -Math.PI / 6, "easeInOut"], [F, Math.PI / 6]]);

  ab.stateMachine("Spinner").animationState("Spin", "spin").entry("Spin");
  return ab;
}

export function pageLoader(viewModels: ViewModels): ArtboardBuilder {
  // Rive draws objects declared first on top, so this goes front to back.
  const ab = new ArtboardBuilder("PageLoader", 240, 240, { viewModels });
  const cupX = 112;
  const cupBottom = 186;
  const cupShape = {
    width: 112,
    height: 102,
    linkCornerRadius: false,
    cornerRadiusTL: 4,
    cornerRadiusTR: 4,
    cornerRadiusBL: 38,
    cornerRadiusBR: 38,
  };

  // Steam wisps
  const wisps = [-26, 0, 26].map((dx, i) => {
    const w = ab.add("Shape", { name: `Steam ${i + 1}`, x: cupX + dx, y: 70, opacity: 0 }, ab.root);
    ab.add("Rectangle", { width: 8, height: 26, linkCornerRadius: true, cornerRadiusTL: 4 }, w);
    ab.fill(w, palette.steam);
    return w;
  });

  // Pouring stream from above, anchored at the top (originY = 0).
  const stream = ab.add("Shape", { name: "Stream", x: cupX, y: 0 }, ab.root);
  const streamRect = ab.add(
    "Rectangle",
    { width: 9, height: 0, originY: 0, linkCornerRadius: true, cornerRadiusTL: 4.5 },
    stream,
  );
  ab.fill(stream, palette.coffee);

  // Cup outline
  const outline = ab.add("Shape", { name: "Cup outline", x: cupX, y: 135 }, ab.root);
  ab.add("Rectangle", cupShape, outline);
  ab.stroke(outline, palette.espresso, 6);

  // Coffee level: a plain rectangle anchored at the bottom (originY = 1),
  // clipped to the cup's shape so it can never spill past the outline.
  const liquid = ab.add("Shape", { name: "Coffee", x: cupX, y: cupBottom }, ab.root);
  const liquidRect = ab.add("Rectangle", { width: 120, height: 0, originY: 1 }, liquid);
  ab.fill(liquid, palette.coffee);

  // Cup body
  const cup = ab.add("Shape", { name: "Cup", x: cupX, y: 135 }, ab.root);
  ab.add("Rectangle", cupShape, cup);
  ab.fill(cup, palette.foam);
  ab.add("ClippingShape", { sourceId: cup.index, fillRule: 0, isVisible: true }, liquid);

  // Handle (behind the cup)
  const handle = ab.add("Shape", { name: "Handle", x: cupX + 56, y: 132 }, ab.root);
  ab.add("Ellipse", { width: 42, height: 46 }, handle);
  ab.stroke(handle, palette.espresso, 8);

  // Saucer
  const saucer = ab.add("Shape", { name: "Saucer", x: 120, y: 196 }, ab.root);
  ab.add("Rectangle", { width: 170, height: 12, linkCornerRadius: true, cornerRadiusTL: 6 }, saucer);
  ab.fill(saucer, palette.crema);

  const F = 210; // 3.5s loop
  const full = 84;
  const anim = ab
    .animation({ name: "brew", durationFrames: F, loop: "loop" })
    // Stream drops in, holds, then the tail falls into the cup.
    .key(stream, "y", [[0, 0], [100, 0, "easeIn"], [124, cupBottom - full]])
    .key(streamRect, "height", [
      [0, 0, "easeIn"],
      [22, cupBottom - 4],
      [100, cupBottom - 4, "easeIn"],
      [124, 0],
    ])
    // Cup fills from the moment the stream lands (frame ~20), fastest at first
    // like a real pour, then drains at the end of the loop.
    .key(liquidRect, "height", [
      [0, 0],
      [20, 0, "easeOut"],
      [118, full],
      [176, full, "easeIn"],
      [204, 0],
    ]);
  wisps.forEach((w, i) => {
    const s = 120 + i * 12;
    anim
      .key(w, "opacity", [[0, 0], [s, 0, "easeOut"], [s + 14, 0.9], [s + 34, 0.9, "easeIn"], [s + 50, 0]])
      .key(w, "y", [[0, 70], [s, 70, "easeOut"], [s + 50, 34]])
      .key(w, "rotation", [[0, 0], [s, 0, "easeInOut"], [s + 25, 0.25, "easeInOut"], [s + 50, -0.2]]);
  });

  ab.stateMachine("Loader").animationState("Brew", "brew").entry("Brew");
  return ab;
}

export function refresh(viewModels: ViewModels): ArtboardBuilder {
  // The app drives this artboard through the "Refresh" view model.
  const viewModel = viewModels.add({
    name: "Refresh",
    properties: [
      { name: "pull", kind: "number", default: 0 },
      { name: "refreshing", kind: "boolean", default: false },
    ],
  });
  const ab = new ArtboardBuilder("Refresh", 128, 128, { viewModels, viewModel });
  const { arc, trim } = ring(ab, 64, 64, 72, 8);
  const b = bean(ab, 64, 64, 30, ab.root);

  // Blend poses for the pull gesture (driven by the `pull` input 0..100).
  ab.animation({ name: "pull_0", durationFrames: 1, loop: "oneShot" })
    .key(trim, "end", [[0, 0]])
    .key(trim, "start", [[0, 0]])
    .key(trim, "offset", [[0, 0]])
    .key(arc, "rotation", [[0, -Math.PI / 2]])
    .key(b, "rotation", [[0, -Math.PI / 2]])
    .key(b, "scaleX", [[0, 0.4]])
    .key(b, "scaleY", [[0, 0.4]]);
  ab.animation({ name: "pull_100", durationFrames: 1, loop: "oneShot" })
    .key(trim, "end", [[0, 0.85]])
    .key(trim, "start", [[0, 0]])
    .key(trim, "offset", [[0, 0]])
    .key(arc, "rotation", [[0, -Math.PI / 2 + Math.PI]])
    .key(b, "rotation", [[0, Math.PI / 6 + Math.PI]])
    .key(b, "scaleX", [[0, 1]])
    .key(b, "scaleY", [[0, 1]]);

  // Refreshing loop: a fixed-length arc spinning, bean pulsing.
  const F = 60;
  ab.animation({ name: "refreshing", durationFrames: F, loop: "loop" })
    .key(trim, "start", [[0, 0]])
    .key(trim, "end", [[0, 0.3]])
    .key(trim, "offset", [[0, 0]])
    .key(arc, "rotation", [[0, Math.PI / 2], [F, Math.PI / 2 + TAU]])
    .key(b, "rotation", [[0, Math.PI / 6 + Math.PI]])
    .key(b, "scaleX", [[0, 1, "easeInOut"], [F / 2, 0.82, "easeInOut"], [F, 1]])
    .key(b, "scaleY", [[0, 1, "easeInOut"], [F / 2, 0.82, "easeInOut"], [F, 1]]);

  ab.stateMachine("Refresh")
    .blendState("Pull", "pull", [
      { animation: "pull_0", value: 0 },
      { animation: "pull_100", value: 100 },
    ], [{ to: "Refreshing", conditions: [{ property: "refreshing", value: true }], durationMs: 150 }])
    .animationState("Refreshing", "refreshing", [
      { to: "Pull", conditions: [{ property: "refreshing", value: false }], durationMs: 250 },
    ])
    .entry("Pull");
  return ab;
}
