import type { PointerContextValue } from '@weasel-js/routing/react';
import type { Vec3 } from '@weasel-js/geom/3d';
import type { ShortcutInput } from '@weasel-js/gestures';
import type { Camera3d, OrbitLimits } from '@weasel-js/kernel3d';
import type { ReactNode } from 'react';
import type { AnnotationsCapability } from '../annotations/types';
import type { CameraGestures } from '../canvas/cameraGestures';
import type { ViewportSize, WorldSpec } from '../canvas/worldSpec';
import type { TrialContribution } from '../chrome/types';
import type { ClockCapability, TrialClock } from '../clock/trialClock';
import type { AnswerSource, ConfigAsker } from '../config/asker';
import type { OverAccess } from '../config/over';
import type { ConfigPath, ConfigSchema } from '../config/types';
import type { JobCapability, JobHandle } from '../job/types';
import type { RulersOption } from '../rulers/types';
import type { TrialInfo } from '../state/types';
import type { ToolCapability } from '../tools/types';

/** What an instrument's `render` is handed: its state and config, the setters
 *  for both, the trial it is mounted in, and a way to emit named events. */
export interface RenderContext<TS = unknown, TC = unknown> {
  state: TS;
  config: TC;
  setState: (next: TS | ((prev: TS) => TS)) => void;
  /** Write a state an edit is passing through, as a handle's drag does: every draft up to the `setState` that
   *  settles it is one undo step, and none at all where that leaves the state as the first draft found it.
   *  Another edit in between ends the step. Settle a canceled drag too, with the state it began on. */
  draftState: (next: TS | ((prev: TS) => TS)) => void;
  /** Write one config value, by dotted path — `'grid.size'` for a leaf under
   *  an `f.group`, `'cellSize'` for one at the root. */
  setConfig: (path: ConfigPath<TC>, value: unknown) => void;
  /** Write one config value that shows what the instrument's own data holds, where an edit on the canvas
   *  changes what a setting reads. It records no undo step and runs no `onConfigChange` or
   *  `useTrialConfigChange` handler: the edit's own undo entry puts the data back, and the setting is shown
   *  again from it. A panel following a scene's selection or a group's center writes through this. */
  showConfig: (path: ConfigPath<TC>, value: unknown) => void;
  /** Say what value an auto path came to, where only the instrument can work it out — a count a build
   *  settles on. Its settings row then quotes that value as it would a resolver's, and a report outranks
   *  the resolver. Nothing stores it: a report for a pinned path is ignored, pinning the path drops it,
   *  and `undefined` or `null` withdraws it. A new function whenever a path goes auto or is pinned, so an effect that
   *  reports lists it among its dependencies and reports afresh in each auto stretch; async work reports through the
   *  one it started with, and its report is dropped if that stretch has ended. Call it from an effect or a callback,
   *  not during `render`. */
  reportAuto: (path: ConfigPath<TC>, value: unknown) => void;
  /** The settings of the schema the instrument's config is drawn over (`f.schema(nodes, { over })`),
   *  which the lab keeps rather than the trial. Absent where it is drawn over none. */
  over?: OverAccess;
  /** labkit persists `view` and restores it on Reset without ever reading
   *  into it. */
  trial: TrialInfo & {
    setView: (next: unknown) => void;
    /** The camera's magnification: a 2D view's zoom, or an orbit's opening
     *  distance over its distance now. Reads 1 and writes nothing with no
     *  camera. */
    zoom: number;
    setZoom: (z: number) => void;
    /** Resolved active tool: this trial's slot, or the lab's. Null when neither
     *  holds one. */
    activeToolId: string | null;
    /** Writes the slot `activeToolId` reads — the trial's own when the
     *  instrument declares `tools`, else the lab's. For an instrument whose
     *  own input changes tool, as a weasel scene's hotkeys do. */
    setActiveTool: (id: string) => void;
    /** Reports the keys that activate each of the instrument's tools now, every tool it holds named, a keyless one
     *  with none: the trial's rail then shows these in place of each `TrialTool.shortcut`. `undefined` withdraws
     *  the report. Each `owner` (compared by identity; one shared owner when omitted) holds a report of its own: the
     *  newest owner's shows, one reporting again keeps its place, and one withdrawing uncovers the report beneath,
     *  or `TrialTool.shortcut` with none left. `TrialSceneCanvas` reports its scene's as its own owner, and
     *  withdraws them as it unmounts. */
    setToolShortcuts: (
      shortcuts: Readonly<Record<string, readonly ShortcutInput[]>> | undefined,
      owner?: object,
    ) => void;
    /** The canvas layers currently shown, in declaration order. labkit skips a
     *  hidden layer's `draw`, so this is the only way to know what was
     *  painted — a legend listing rows the view did not draw needs it. */
    visibleLayers: readonly string[];
    /**
     * Where the pointer is over this trial, in the instrument's world:
     * `get()` answers `{ world, viewId }`, where `viewId` starts with
     * `STAGE_VIEW_ID` over the trial's own camera and `OVERVIEW_VIEW_ID` over
     * a `<TrialOverview>`, or `null` when it is over neither. A key handler
     * reading it works over either view. An orbit has no world point under
     * the pointer, so over one this stays `null`.
     */
    pointer: PointerContextValue;
    /** The trial's clock, present when the instrument declares `clock`. */
    clock?: TrialClock;
    /** `point`, in the instrument's world, moved onto the nearest guide in reach while the trial snaps to its
     *  guides (`rulers`); `point` itself otherwise. */
    snap: (point: Point) => Point;
  };
  emit: (event: string) => void;
  /** Present only when the instrument declares a `job`. */
  job?: JobHandle;
}

/** One 2D canvas layer of an instrument, drawn in declaration order.
 *
 *  `draw` is called with the camera already applied, so it works in world
 *  coordinates. `zoom` is passed for the things that must not scale with it —
 *  set `ctx.lineWidth = 1 / zoom` to keep a hairline hairline. */
export interface CanvasLayer<TS = unknown, TC = unknown> {
  id: string;
  /** Redraw every frame the trial's clock moves, not only when state, config
   *  or the view change. For a layer that reads `elapsed`, `pass` or `phase`. */
  timed?: boolean;
  draw: (
    ctx: CanvasRenderingContext2D,
    args: {
      state: TS;
      config: TC;
      /** As `RenderContext.over`. */
      over?: OverAccess;
      zoom: number;
      /** The trial clock's, as `TrialClock` has them; 0 with no clock. */
      elapsed: number;
      pass: number;
      phase: number;
    },
  ) => void;
}

/** Declares that an instrument draws to a canvas: its layers, and where the
 *  view starts. */
export interface CanvasCapability<TS = unknown, TC = unknown> {
  layers: CanvasLayer<TS, TC>[];
  /** The coordinate system this instrument's world is in. Omitted, world (0,0)
   *  sits at the canvas top-left with y running down — what labkit assumed
   *  before an instrument could say otherwise. */
  worldSpec?: WorldSpec;
  /** Where the view starts. A function is called once the canvas knows its
   *  size, so an instrument can frame content it can only place in terms of
   *  the viewport; until then the trial's view is `null`. */
  initialView?: ViewTransform2D | ((size: ViewportSize) => ViewTransform2D);
  /** Widens the camera's default zoom clamp; the opening zoom stays reachable
   *  regardless of these. */
  minZoom?: number;
  maxZoom?: number;
  /** Which gestures the trial's camera takes; the rest reach the page.
   *  `<Lab gestures>` overrides these one by one. Omitted, all of them. */
  gestures?: CameraGestures;
  /** Rulers along the canvas, reading the world through `worldSpec`, and the guides dragged off them. Offered,
   *  not shown: the trial's Guides menu turns them on. An orbit takes none, since a ruler measures a 2D view. */
  rulers?: RulersOption;
  /** Hears a press released without dragging, at the world point it landed on, while `gestures.tap` is on. */
  onTap?: (world: { x: number; y: number }, ctx: RenderContext<TS, TC>) => void;
}

/** Declares that an instrument's DOM is content of a fixed size, which the
 *  trial pans and zooms the way it does a canvas's layers. Not combined with
 *  `canvas`: there the DOM is an unzoomed overlay, and `canvas` wins. */
export interface StageCapability<TS = unknown, TC = unknown> {
  /** The content's own size in CSS pixels, at zoom 1. */
  size: ViewportSize;
  /** Where the view starts. Omitted, the content opens centered and shrunk to
   *  fit (`fitStage`). A function is called once the stage knows its size. */
  initialView?: ViewTransform2D | ((viewport: ViewportSize) => ViewTransform2D);
  minZoom?: number;
  maxZoom?: number;
  /** As `CanvasCapability.gestures`. */
  gestures?: CameraGestures;
  /** As `CanvasCapability.rulers`, reading the content's CSS px from its top-left. */
  rulers?: RulersOption;
  /** Drawn over the content in viewport pixels, outside the camera — a legend,
   *  a floating panel, anything that must not zoom with the picture. */
  overlay?: (ctx: RenderContext<TS, TC>) => ReactNode;
}

/**
 * Declares that an instrument draws a 3D scene through an orbit camera — the
 * 3D sibling of `canvas` and `stage`. The trial owns the camera: it keeps it in
 * the trial's `view` as a kernel3d `Camera3d`, so it persists and Clone copies
 * it, and turns it with the trial's gestures. The instrument's DOM fills the
 * camera's element; whatever draws the scene reads the camera with
 * `useOrbitView()`, and chrome reads it with `useTrialOrbit()`. Not combined
 * with `canvas` or `stage`.
 */
export interface OrbitCapability<TS = unknown, TC = unknown> {
  /** Where the camera opens, and where Reset and the `home` gesture return it:
   *  the fields given, over kernel3d's `createCamera` defaults. A function is
   *  called once the camera's element knows its size; until then the trial's
   *  view is `null`. */
  initialView?: Partial<Camera3d> | ((viewport: ViewportSize) => Partial<Camera3d>);
  /** How far the camera turns and travels, in the scene's own units.
   *  Omitted fields are kernel3d's `DEFAULT_ORBIT_LIMITS`. */
  limits?: Partial<OrbitLimits>;
  /** The scene's up, the `World3d.up` its deps are built with: a pan and a dolly slide the target against it. Draw
   *  with the same axis (`cameraViewProjection(camera, aspect, up)`). Default +y. */
  up?: Vec3;
  /** As `CanvasCapability.gestures`. A drag turns the camera and Shift+drag
   *  pans its target; the wheel and a pinch dolly; a double click goes home. */
  gestures?: CameraGestures;
  /** The camera holds still: the trial binds none of its gestures, whatever
   *  `gestures` or `<Lab gestures>` say. The instrument can still move it with
   *  `setCamera`, and the lab's zoom chrome still dollies it. A 3D lab that
   *  wants no camera controls declares this rather than leaving `orbit` out,
   *  which `useOrbitView` warns of. */
  fixed?: boolean;
  /** As `StageCapability.overlay`. */
  overlay?: (ctx: RenderContext<TS, TC>) => ReactNode;
}

/** Declares which of an instrument's layers the trial should offer
 *  show/hide controls for. */
export interface LayerCapability {
  /** In list order. A bare string is a layer id that doubles as its own label;
   *  give a descriptor instead to label a layer or mark it `alwaysOn`. */
  ids: readonly (string | LayerDescriptor)[];
}

/** Declares that an instrument accepts items dragged from a palette: what the
 *  palette offers, what a drop does to the state, and — optionally — live
 *  feedback during the drag. */
export interface DragDropCapability<TS = unknown, TC = unknown> {
  palette: PaletteItem[] | ((state: TS, config: TC) => PaletteItem[]);
  onDrop: (worldPos: Point, item: PaletteItem, state: TS, config: TC) => TS;
  /** Whether a drop here would be accepted, drawn as the drag's feedback ring. Asked again at the release:
   *  an answer of `ok: false` there drops nothing, so `onDrop` need not repeat the check. */
  onDragOver?: (worldPos: Point, item: PaletteItem, state: TS, config: TC) => DragFeedback | null;
  /** Not called yet: a trial whose instrument declares it warns in development, and a press on a placed item
   *  does nothing. */
  pickUp?: (hit: HitResult, state: TS, config: TC) => { item: PaletteItem; state: TS } | null;
}

/** How an instrument's undo records: which emitted events snapshot its state
 *  and config, and how many snapshots to keep. */
export interface UndoCapability {
  /** Default `['state.change', 'config.change', 'guides.change']`. `guides.change` is a guide placed, moved or
   *  removed off the trial's rulers; a saved history leaves those steps out, since the guides are not saved. */
  snapshotOn?: string[];
  maxDepth?: number;
}

/** The name of an event an instrument emits through `RenderContext.emit`. */
export type SystemEvent = string;

/** A point in world coordinates. */
export type Point = { x: number; y: number };
/** What a hit-test found, and where. */
export type HitResult = { hit: boolean; layerId?: string; pointId?: string };
/** A trial's camera. `zoom` is always positive and finite once labkit holds
 *  it — see `normalize2DView`. */
export type ViewTransform2D = { zoom: number; pan: Point };
/** A layer as the layer list shows it. `alwaysOn` layers cannot be hidden. */
export type LayerDescriptor = { id: string; label: string; alwaysOn?: boolean };
/** One draggable entry in an instrument's palette. */
export type PaletteItem = { id: string; label: string; data?: unknown };
/** Whether a drop would be accepted at the current position, and why not if
 *  it would not. */
export type DragFeedback = { ok: boolean; reason?: string };

/**
 * The camera an instrument draws through, of which a trial has one: a `canvas`, with or without a `stage` as its
 * overlay; a `stage` alone; an `orbit`; or none. Only a canvas takes a drop, so `dragDrop` goes with `canvas`.
 *
 * `orbit: false` says the instrument draws 3D with a camera of its own, which silences the warning a 3D view in a
 * trial with no orbit raises.
 */
export type CameraDeclaration<TS = unknown, TC = unknown> =
  | {
      canvas: CanvasCapability<TS, TC>;
      stage?: StageCapability<TS, TC>;
      /** A palette to drag from onto the canvas. */
      dragDrop?: DragDropCapability<TS, TC>;
      orbit?: false;
    }
  | {
      canvas?: undefined;
      stage?: StageCapability<TS, TC>;
      dragDrop?: undefined;
      orbit?: false;
    }
  | {
      orbit: OrbitCapability<TS, TC>;
      canvas?: undefined;
      stage?: undefined;
      dragDrop?: undefined;
    };

/** What an instrument declares beside its camera. */
export interface InstrumentCore<TS = unknown, TC = unknown, TItem = unknown> {
  /** The id a trial record names its instrument by. */
  name: string;
  /** What a trial of this instrument and the add-trial menu read. Default: `name`. */
  title?: string;
  /** Draws a trial's title in its title bar — as links, say — where the bare text would go. It is handed the
   *  title the trial reads, which a rename may have changed, and the trial's config as its instrument reads it, so
   *  it redraws as that changes; the text still names the trial everywhere else. Return `null` to draw no title. */
  renderTitle?: (title: string, trial: { config: TC }) => ReactNode;
  /** The config a new trial starts from. Default: `config`'s defaults, or `{}` where the instrument declares no
   *  `config`. Read it through `defaultConfigOf`. */
  defaultConfig?: () => TC;
  /** The state a new or reset trial opens on, from its config as `render` reads it: auto paths resolved. */
  initialState: (config: TC) => TS;
  /** The instrument's config, declared once: values, types and controls.
   *  Without it the instrument has no settings panel. */
  config?: ConfigSchema<TC>;
  /** Says when the functions in `config` answer differently for a trial under the same config, as ones reading
   *  something the instrument keeps per trial do. Its panel then asks them again. */
  answers?: AnswerSource;
  /** The instrument's DOM. With `canvas`, this renders as an overlay above the
   *  layers rather than instead of them; return `null` for canvas only. It is
   *  called in a component of its own inside the trial, so the hooks it calls see
   *  the trial's providers (`useTrialConfigChange`, `useTrialHistory`,
   *  `useTrialTitle`). Replacing the instrument keeps that component mounted, so a replacement's `render` must
   *  call the same hooks in the same order; one that calls different hooks needs a new React `key` on what hosts
   *  the trial, so it remounts. */
  render: (ctx: RenderContext<TS, TC>) => ReactNode;
  onConfigChange?: (config: TC, prev: TC, state: TS) => TS;
  /** Moves a stored config's values to where the current schema keeps them —
   *  `gridSize` to `grid.size` — before the defaults fill its gaps, so it
   *  returns only what it moved and leaves the rest to them. It runs on every
   *  read of a stored config, including one already moved, so it must hand
   *  back a current config unchanged. If it moves or removes an Auto-capable setting,
   *  declare `migrateAutoPath` for that setting as well. */
  migrateConfig?: (stored: unknown) => unknown;
  /** Moves a stored dotted Auto path to its current path. Return the path unchanged if it
   *  is current, or undefined if it was removed. */
  migrateAutoPath?: (stored: string) => string | undefined;
  serialize?: (state: TS) => unknown;
  deserialize?: (data: unknown, config: TC) => TS;
  layers?: LayerCapability;
  /** Undo and redo, on by default: the trial snapshots `state` and `config`
   *  together on the events `UndoCapability.snapshotOn` names. `false` turns them off. */
  undo?: UndoCapability | false;
  /** Tools this instrument offers. Declaring them gives the trial a palette
   *  region and its own tool slot. */
  tools?: ToolCapability;
  /** Regions of this instrument that accept marks, and optionally what a mark
   *  is allowed to mean. Declaring it is what makes the trial provide the
   *  annotation overlay and its chrome. */
  annotations?: AnnotationsCapability<TS, TC>;
  /** Chrome this instrument contributes beyond what its capabilities imply. */
  chrome?: TrialContribution[];
  /** Gives the trial a clock: playback time that layers, renderers and chrome
   *  read and drive. `'lab'` plays on the lab's own clock, which `<Lab clock>`
   *  declares, so every trial declaring it shares one time. A function is
   *  called with the trial's config, and the trial asking, on every render: the clock follows it
   *  (`null` for none), keeping its place when the declaration changes. */
  clock?: ClockCapability | 'lab' | ((config: TC, asker?: ConfigAsker) => ClockCapability | null);
  /** Work too slow to do during a render. The runtime starts it, aborts it on
   *  unmount and on a `key` change, and renders progress into the trial. */
  job?: JobCapability<TS, TC, TItem>;
}

/**
 * An instrument: one self-contained interactive experiment a lab can host.
 *
 * It owns two pieces of data — `config`, the settings the control panel edits,
 * and `state`, what the experiment is currently doing — and renders from both.
 * The optional capability fields declare what else it wants from the runtime:
 * a canvas, a layer list, palette drag-and-drop. Declaring a capability is
 * what makes the trial provide the corresponding chrome. Undo is the
 * exception: every trial has it unless the instrument declares `undo: false`.
 */
export type Instrument<TS = unknown, TC = unknown, TItem = unknown> = InstrumentCore<
  TS,
  TC,
  TItem
> &
  CameraDeclaration<TS, TC>;

/** Instruments as a lab receives them. `any` rather than `unknown` because
 *  parameter contravariance keeps a `defineInstrument<TS, TC>` result out of
 *  an `Instrument<unknown, unknown>[]`; it is contained to this alias. */
// biome-ignore lint/suspicious/noExplicitAny: see above
export type InstrumentList = readonly Instrument<any, any, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any -- contravariant TC; see above
