// Small scene-building DSL on top of the raw writer: artboards, shapes,
// keyframed animations and state machines, with ids resolved automatically.

import { T } from "./keys.ts";
import type { PropValue, RiveObject } from "./riv-writer.ts";

type TypeName = keyof typeof T;
type PropsOf<N extends TypeName> = Partial<
  Record<keyof (typeof T)[N]["props"], PropValue>
>;

function obj<N extends TypeName>(type: N, props: PropsOf<N>): RiveObject {
  const keys = T[type].props as Record<string, number>;
  return {
    typeKey: T[type].typeKey,
    props: Object.entries(props).map(([name, value]) => {
      const key = keys[name];
      if (key === undefined) throw new Error(`${type} has no property ${name}`);
      return [key, value as PropValue];
    }),
  };
}

export type Ease = "linear" | "hold" | "easeIn" | "easeOut" | "easeInOut";
const easings: Record<Exclude<Ease, "linear" | "hold">, (t: number) => number> =
  {
    easeIn: (t) => t * t * t,
    easeOut: (t) => 1 - Math.pow(1 - t, 3),
    easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  };

/** [frame, value, ease used to reach the NEXT key] */
export type Key = [frame: number, value: number, ease?: Ease];

interface Track {
  object: number;
  property: number;
  color: boolean;
  keys: Key[];
}

export interface AnimationSpec {
  name: string;
  durationFrames: number;
  loop: "oneShot" | "loop" | "pingPong";
  fps?: number;
}

export class Animation {
  tracks: Track[] = [];
  spec: AnimationSpec;
  constructor(spec: AnimationSpec) {
    this.spec = spec;
  }

  /** Animate a double property. Eased segments are baked into linear keys. */
  key<N extends TypeName>(
    target: Ref<N>,
    property: keyof (typeof T)[N]["props"],
    keys: Key[],
  ): this {
    const propKey = (T[target.type].props as Record<string, number>)[
      property as string
    ];
    this.tracks.push({ object: target.index, property: propKey, color: false, keys });
    return this;
  }

  toObjects(): RiveObject[] {
    const out: RiveObject[] = [
      obj("LinearAnimation", {
        name: this.spec.name,
        fps: this.spec.fps ?? 60,
        duration: this.spec.durationFrames,
        loopValue: { oneShot: 0, loop: 1, pingPong: 2 }[this.spec.loop],
      }),
    ];
    // Group tracks by object.
    const byObject = new Map<number, Track[]>();
    for (const t of this.tracks) {
      byObject.set(t.object, [...(byObject.get(t.object) ?? []), t]);
    }
    for (const [objectId, tracks] of byObject) {
      out.push(obj("KeyedObject", { objectId }));
      for (const track of tracks) {
        out.push(obj("KeyedProperty", { propertyKey: track.property }));
        for (const [frame, value, interp] of bake(track.keys)) {
          out.push(
            obj("KeyFrameDouble", {
              frame,
              value,
              interpolationType: interp === "hold" ? 0 : 1,
            }),
          );
        }
      }
    }
    return out;
  }
}

function bake(keys: Key[]): Array<[number, number, "hold" | "linear"]> {
  const out: Array<[number, number, "hold" | "linear"]> = [];
  for (let i = 0; i < keys.length; i++) {
    const [f0, v0, ease = "linear"] = keys[i];
    const next = keys[i + 1];
    if (!next || ease === "linear" || ease === "hold") {
      out.push([f0, v0, ease === "hold" ? "hold" : "linear"]);
      continue;
    }
    const [f1, v1] = next;
    const fn = easings[ease];
    const step = 2;
    for (let f = f0; f < f1; f += step) {
      const t = (f - f0) / (f1 - f0);
      out.push([f, v0 + (v1 - v0) * fn(t), "linear"]);
    }
  }
  return out;
}

export interface Ref<N extends TypeName> {
  type: N;
  index: number;
}

// ---------------------------------------------------------------------------
// View models (data binding). This replaces state machine inputs, which the
// runtime now reports as deprecated. The app sets these properties at runtime.

export type VmPropertyKind = "number" | "boolean";
export interface ViewModelSpec {
  name: string;
  properties: Array<{ name: string; kind: VmPropertyKind; default: number | boolean }>;
}

export class ViewModels {
  list: ViewModelSpec[] = [];

  add(spec: ViewModelSpec): number {
    this.list.push(spec);
    return this.list.length - 1;
  }

  /** Path bytes used by DataBindContext.sourcePathIds: varuint [viewModel, property]. */
  path(viewModel: number, property: string): { bytes: Uint8Array; kind: VmPropertyKind } {
    const vm = this.list[viewModel];
    const index = vm.properties.findIndex((p) => p.name === property);
    if (index < 0) throw new Error(`View model ${vm.name} has no property ${property}`);
    return { bytes: Uint8Array.from([viewModel, index]), kind: vm.properties[index].kind };
  }

  toObjects(): RiveObject[] {
    const out: RiveObject[] = [];
    this.list.forEach((vm, vmIndex) => {
      out.push(obj("ViewModel", { name: vm.name }));
      for (const p of vm.properties) {
        out.push(
          p.kind === "number"
            ? obj("ViewModelPropertyNumber", { name: p.name })
            : obj("ViewModelPropertyBoolean", { name: p.name }),
        );
      }
      out.push(obj("ViewModelInstance", { viewModelId: vmIndex, name: "Default" }));
      vm.properties.forEach((p, i) => {
        out.push(
          p.kind === "number"
            ? obj("ViewModelInstanceNumber", { viewModelPropertyId: i, propertyValue: Number(p.default) })
            : obj("ViewModelInstanceBoolean", { viewModelPropertyId: i, propertyValue: Boolean(p.default) }),
        );
      });
    });
    return out;
  }
}

/** A bindable property followed by the data bind that feeds it from the view model. */
function bindable(path: { bytes: Uint8Array; kind: VmPropertyKind }): RiveObject[] {
  return path.kind === "number"
    ? [
        obj("BindablePropertyNumber", {}),
        obj("DataBindContext", { propertyKey: T.BindablePropertyNumber.props.propertyValue, sourcePathIds: path.bytes }),
      ]
    : [
        obj("BindablePropertyBoolean", {}),
        obj("DataBindContext", { propertyKey: T.BindablePropertyBoolean.props.propertyValue, sourcePathIds: path.bytes }),
      ];
}

interface Condition {
  property: string;
  op?: "==" | "!=" | "<=" | ">=" | "<" | ">";
  value: number | boolean;
}
interface TransitionSpec {
  to: string;
  conditions?: Condition[];
  durationMs?: number;
  exitTimeMs?: number;
}
interface StateSpec {
  name: string;
  kind: "animation" | "blend1d";
  animation?: string;
  blendProperty?: string;
  blend?: Array<{ animation: string; value: number }>;
  transitions: TransitionSpec[];
}

export class StateMachineBuilder {
  states: StateSpec[] = [];
  entryTo = "";
  anyTransitions: TransitionSpec[] = [];
  name: string;
  viewModels: ViewModels;
  viewModel: number | undefined;
  constructor(name: string, viewModels: ViewModels, viewModel: number | undefined) {
    this.name = name;
    this.viewModels = viewModels;
    this.viewModel = viewModel;
  }

  entry(to: string): this {
    this.entryTo = to;
    return this;
  }
  fromAny(t: TransitionSpec): this {
    this.anyTransitions.push(t);
    return this;
  }
  animationState(name: string, animation: string, transitions: TransitionSpec[] = []): this {
    this.states.push({ name, kind: "animation", animation, transitions });
    return this;
  }
  /** Blend between poses using a number property of the artboard's view model. */
  blendState(
    name: string,
    blendProperty: string,
    blend: Array<{ animation: string; value: number }>,
    transitions: TransitionSpec[] = [],
  ): this {
    this.states.push({ name, kind: "blend1d", blendProperty, blend, transitions });
    return this;
  }

  private path(property: string) {
    if (this.viewModel === undefined) throw new Error(`${this.name}: artboard has no view model`);
    return this.viewModels.path(this.viewModel, property);
  }

  toObjects(animationIndex: (name: string) => number): RiveObject[] {
    const out: RiveObject[] = [
      obj("StateMachine", { name: this.name }),
      obj("StateMachineLayer", { name: "Layer 1" }),
    ];

    // Layer state order: Entry(0), Any(1), Exit(2), then custom states.
    const stateIndex = (name: string): number => {
      const i = this.states.findIndex((s) => s.name === name);
      if (i < 0) throw new Error(`Unknown state ${name}`);
      return i + 3;
    };
    const transitions = (list: TransitionSpec[]): RiveObject[] => {
      const res: RiveObject[] = [];
      for (const t of list) {
        let flags = 0;
        if (t.exitTimeMs !== undefined) flags |= 1 << 2; // EnableExitTime
        res.push(
          obj("StateTransition", {
            stateToId: stateIndex(t.to),
            flags,
            duration: t.durationMs ?? 0,
            ...(t.exitTimeMs !== undefined ? { exitTime: t.exitTimeMs } : {}),
          }),
        );
        for (const c of t.conditions ?? []) {
          const path = this.path(c.property);
          const opValue = ["==", "!=", "<=", ">=", "<", ">"].indexOf(c.op ?? "==");
          res.push(obj("TransitionViewModelCondition", { opValue }));
          res.push(...bindable(path));
          res.push(obj("TransitionPropertyViewModelComparator", {}));
          res.push(
            path.kind === "number"
              ? obj("TransitionValueNumberComparator", { value: Number(c.value) })
              : obj("TransitionValueBooleanComparator", { value: Boolean(c.value) }),
          );
        }
      }
      return res;
    };

    out.push(obj("EntryState", {}));
    out.push(...transitions([{ to: this.entryTo }]));
    out.push(obj("AnyState", {}));
    out.push(...transitions(this.anyTransitions));
    out.push(obj("ExitState", {}));
    for (const s of this.states) {
      if (s.kind === "animation") {
        out.push(obj("AnimationState", { animationId: animationIndex(s.animation!) }));
      } else {
        // The blend state picks up the bindable property imported just before it.
        out.push(...bindable(this.path(s.blendProperty!)));
        out.push(obj("BlendState1DViewModel", {}));
        for (const b of s.blend!) {
          out.push(
            obj("BlendAnimation1D", { animationId: animationIndex(b.animation), value: b.value }),
          );
        }
      }
      out.push(...transitions(s.transitions));
    }
    return out;
  }
}

export class ArtboardBuilder {
  objects: RiveObject[] = [];
  animations: Animation[] = [];
  stateMachines: StateMachineBuilder[] = [];
  viewModels: ViewModels;
  viewModel: number | undefined;

  constructor(
    name: string,
    width: number,
    height: number,
    opts: { viewModels: ViewModels; viewModel?: number; background?: number },
  ) {
    this.viewModels = opts.viewModels;
    this.viewModel = opts.viewModel;
    const { background } = opts;
    this.objects.push(
      obj("Artboard", {
        name,
        width,
        height,
        originX: 0,
        originY: 0,
        clip: true,
        defaultStateMachineId: 0,
        ...(opts.viewModel !== undefined ? { viewModelId: opts.viewModel } : {}),
      }),
    );
    if (background !== undefined) {
      const bg = this.add("Shape", { name: "Background", x: width / 2, y: height / 2 }, this.root);
      this.add("Rectangle", { width, height }, bg);
      this.fill(bg, background);
    }
  }

  get root(): Ref<"Artboard"> {
    return { type: "Artboard", index: 0 };
  }

  add<N extends TypeName>(type: N, props: PropsOf<N>, parent?: Ref<TypeName>): Ref<N> {
    const p = parent ? { parentId: parent.index } : {};
    this.objects.push(obj(type, { ...props, ...p } as PropsOf<N>));
    return { type, index: this.objects.length - 1 };
  }

  fill(shape: Ref<TypeName>, color: number): Ref<"SolidColor"> {
    const f = this.add("Fill", {}, shape);
    return this.add("SolidColor", { colorValue: color }, f);
  }

  stroke(
    shape: Ref<TypeName>,
    color: number,
    thickness: number,
    cap: "butt" | "round" | "square" = "round",
  ): Ref<"Stroke"> {
    const s = this.add(
      "Stroke",
      { thickness, cap: { butt: 0, round: 1, square: 2 }[cap], join: 1 },
      shape,
    );
    this.add("SolidColor", { colorValue: color }, s);
    return s;
  }

  animation(spec: AnimationSpec): Animation {
    const a = new Animation(spec);
    this.animations.push(a);
    return a;
  }

  stateMachine(name: string): StateMachineBuilder {
    const sm = new StateMachineBuilder(name, this.viewModels, this.viewModel);
    this.stateMachines.push(sm);
    return sm;
  }

  toObjects(): RiveObject[] {
    const index = (name: string): number => {
      const i = this.animations.findIndex((a) => a.spec.name === name);
      if (i < 0) throw new Error(`Unknown animation ${name}`);
      return i;
    };
    return [
      ...this.objects,
      ...this.animations.flatMap((a) => a.toObjects()),
      ...this.stateMachines.flatMap((sm) => sm.toObjects(index)),
    ];
  }
}

export function backboard(): RiveObject {
  return obj("Backboard", {});
}
