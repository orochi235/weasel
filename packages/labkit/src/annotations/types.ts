import type { Rect } from '@weasel-js/geom';
import type { RefObject } from 'react';
import type { ViewTransform2D } from '../instrument/types';
import type { TrialInfo } from '../state/types';
import type { MarkStyle, PaintableMark } from './export/paint';
import type { ContentSize, ContentWindow } from './overlay/view';
import type { SerializedMarkHistory } from './records/history';
import type { MarkScene } from './records/store';

/** A point in fractions of a target's content box. */
export interface FracPoint {
  x: number;
  y: number;
}

/** A rectangle in fractions of a target's content box.
 *
 *  Fractions rather than pixels because a mark must survive a change of render
 *  resolution: the picture gets bigger, the mark stays on the same feature. */
export type FracRect = Rect;

/** What shape a mark is. The kinds map onto weasel's own tools; an arrow is a
 *  line carrying an end marker, not a separate geometry. A point is zero-size
 *  bounds at its position. */
export type AnnotationKind = 'stroke' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text' | 'point';

/** One selectable status in an instrument's meaning tier. */
export interface AnnotationStatus {
  id: string;
  label: string;
  /** What a mark in this status is drawn in. Omitted, it takes the default
   *  mark color — a status is allowed to be a label and nothing more. */
  color?: string;
}

/** The optional meaning tier: what a mark means, as opposed to where it is.
 *  An instrument declaring it gets labkit's own chrome for the vocabulary;
 *  one that omits it keeps `meta` and owns meaning entirely. */
export interface AnnotationMeaning {
  statuses?: readonly AnnotationStatus[];
}

/** What labkit keeps in a mark's scene-node data. */
export interface AnnotationData {
  target: string;
  kind: AnnotationKind;
  /** Vertices for the kinds a bounding box cannot describe — a line's two
   *  ends, a stroke's path — in fractions of the mark's own bounds, so moving
   *  or resizing the bounds carries them along. A point stores none: it is its
   *  bounds' origin. `Annotation.points` is this restated in the target's
   *  content box. */
  shape?: readonly FracPoint[];
  title?: string;
  status?: string;
  tags?: readonly string[];
  meta?: unknown;
  /** Line width in world units; omitted, the default mark width. */
  width?: number;
  /** CSS color; omitted, the default mark color. A status's own color wins over it. */
  color?: string;
  /** A text mark's font size in world units; omitted, the default. */
  fontSize?: number;
  /** The target's `positionDependsOn` values when the mark was made. Compared
   *  against the live config to answer whether the mark still describes the
   *  same picture. */
  seen?: Readonly<Record<string, unknown>>;
  /** The target's `positionValues` when the mark was made, compared the same way. */
  positionValues?: Readonly<Record<string, unknown>>;
}

/** A mark, as the store reports it. `id` is `<target>/<node>`: one scene per
 *  target means a node id is only unique within one. */
export interface Annotation extends Omit<AnnotationData, 'shape'> {
  id: string;
  /** Bounds in fractions of the target's content box. */
  frac: FracRect;
  /** Vertices in fractions of the target's content box, wherever the bounds
   *  now are. A point's one entry is its bounds' origin. */
  points?: readonly FracPoint[];
}

/** What every new mark takes, whatever its kind. */
export interface AnnotationInitBase {
  target: string;
  frac: FracRect;
  /** In the target's content box. Stored relative to `frac`, so they should
   *  lie inside it; a point takes its position from `frac` alone. */
  points?: readonly FracPoint[];
  title?: string;
  status?: string;
  tags?: readonly string[];
  meta?: unknown;
  /** CSS color; every kind draws in one. */
  color?: string;
}

/**
 * A new mark, before the store gives it an id and dates it. Its style fields are the ones its kind draws with: `width`
 * on a kind drawn as a line, `fontSize` on text, and neither on a point, whose ring is sized on screen. `add` drops a
 * field the kind does not draw, for a caller the compiler did not see.
 */
export type AnnotationInit =
  | (AnnotationInitBase & {
      kind: 'stroke' | 'line' | 'arrow' | 'rect' | 'ellipse';
      width?: number;
      fontSize?: never;
    })
  | (AnnotationInitBase & { kind: 'text'; fontSize?: number; width?: never })
  | (AnnotationInitBase & { kind: 'point'; width?: never; fontSize?: never });

/** Filters, ANDed. A mark matches `tags` when it carries every tag listed. */
export interface AnnotationQuery {
  target?: string;
  kind?: AnnotationKind;
  status?: string;
  tags?: readonly string[];
  where?: (a: Annotation) => boolean;
}

/** What a mark's meaning can be patched to. Geometry moves through `frac` /
 *  `points`; everything else is the meaning tier. `frac` alone carries the
 *  vertices with it; `points` alone moves the bounds to enclose them. */
export type AnnotationPatch = Partial<
  Pick<
    Annotation,
    'frac' | 'points' | 'title' | 'status' | 'tags' | 'meta' | 'width' | 'color' | 'fontSize'
  >
>;

/** A target's own picture, handed over for an export to draw marks on top of.
 *  labkit cannot rasterize it: it is the consumer's DOM. `svg` is the one that
 *  keeps the export vector all the way through. */
export type CaptureSource = (
  | { kind: 'svg'; markup: string }
  | { kind: 'image'; src: string }
  | { kind: 'canvas'; canvas: HTMLCanvasElement }
) & {
  /** The content box as the base found it, sizing the export and its marks in place of the target's `content`, which
   *  was measured before `base()` ran: a target that renders its content only for the capture knows it only then. */
  content?: { width: number; height: number };
};

/** What an export produces, and at what resolution. */
export interface CaptureOptions {
  /** `png` rasterizes; `svg` stays vector, which needs the base to be one too
   *  — a raster base embeds as an `<image>`. Default `png`. */
  format?: 'png' | 'svg';
  /** Output pixels per unit of the target's content box, positive and finite: a capture throws on any other. Default
   *  2. */
  scale?: number;
}

/** A finished export. `width`/`height` are the output's, not the content
 *  box's — `content × scale`. */
export interface CaptureResult {
  target: string;
  blob: Blob;
  format: 'png' | 'svg';
  width: number;
  height: number;
}

/** What the store needs to know about a target: enough to convert a position
 *  and to date a mark. `AnnotationTarget` adds what only the overlay reads. */
export interface AnnotationTargetInfo {
  id: string;
  /** Intrinsic content size in CSS pixels at zoom 1 — the box fractions are
   *  fractions *of*, and the target's world. */
  content: ContentSize;
  /** Config keys whose change means a stored position no longer refers to the
   *  same picture. labkit snapshots and compares them without knowing what any
   *  of them mean. */
  positionDependsOn?: readonly string[];
  /** What else the picture's position was worked out from, each value under a name of its own: the parts of the
   *  instrument's state that move it (`{ from: state.from, to: state.to }`), or anything computed from them. labkit
   *  keeps them beside a new mark, and the mark is stale once one differs. Values a mark can save as JSON, with
   *  `null` for none: `undefined` is kept nowhere and compared with nothing. */
  positionValues?: Readonly<Record<string, unknown>>;
  /** The target's own picture, for an export to draw marks over. A target
   *  declaring none exports its marks on transparency, which fails visibly
   *  rather than producing a blank brick. `scale` is the export's output
   *  pixels per unit of `content`, for a raster base to draw as sharp.
   *
   *  Here rather than on `AnnotationTarget` because the store is what calls
   *  it: `ref` and `view` are the React-shaped half only the overlay reads. */
  base?: (scale?: number) => CaptureSource | Promise<CaptureSource>;
}

/** One region of an instrument that accepts marks. */
export interface AnnotationTarget extends AnnotationTargetInfo {
  /** The element the overlay tracks and takes input from. A ref object gives no notice when its element changes, so
   *  moving it to another element must come with a render of the trial, as with any ref-driven overlay: the overlay
   *  reads it again on that render, or when the element it tracks resizes or leaves the document. */
  ref: RefObject<HTMLElement | null>;
  /** The pane's camera, mirrored so marks pan and zoom with what they mark. */
  view?: ViewTransform2D;
  /** For an element that scrolls its content, the part of the content box its
   *  own box shows, in content units: its scroll offset and its layout size.
   *  Ignored when `view` is given. Default: the whole content box. The overlay
   *  asks for targets again when anything inside the element scrolls. */
  shown?: ContentWindow;
}

/** An instrument's own `canvas` as a region that accepts marks. labkit supplies what an `AnnotationTarget` has to:
 *  the element, the trial's camera, and for an export the picture, the layers the trial shows drawn again over
 *  `canvas` alone, whatever part of it the camera is on. */
export interface CanvasAnnotationTarget extends Omit<AnnotationTargetInfo, 'content'> {
  /** The part of the instrument's world a mark's position is a fraction of and an export shows. A world unit is a CSS
   *  pixel at zoom 1. A mark can be drawn outside it, and an export leaves that out. */
  canvas: Rect;
  /** The color an export lays under the layers, which in a trial lie over the lab's own ground. Default none:
   *  transparent where no layer draws. */
  ground?: string;
}

/** Where an instrument keeps its own marks. Declaring this means labkit never
 *  writes its trial slot — for an instrument whose marks belong in a format it
 *  already owns. Both halves are called outside React; `save` is already
 *  debounced by the time it arrives. A trial shows an empty body until `load`
 *  settles. */
export interface AnnotationStorage {
  load: () => Promise<SerializedMarkStore | null | undefined>;
  save: (doc: SerializedMarkStore) => void;
}

/** The annotation tools a lab's rail can carry. */
export type AnnotationToolId =
  'pointer' | 'select' | 'stroke' | 'line' | 'arrow' | 'rect' | 'ellipse' | 'text';

/** Whether a selection can stand in several of a trial's targets at once.
 *  `'exclusive'` clears every other target when a mark is selected in one;
 *  `'per-target'` lets each target keep its own. */
export type AnnotationSelectionMode = 'exclusive' | 'per-target';

/** Declares that an instrument accepts marks: which regions take them,
 *  optionally what a mark is allowed to mean, and optionally where they live. */
export interface AnnotationsCapability<TS = unknown, TC = unknown> {
  /** `trial` is which trial is asking: a declaration made once per instrument
   *  is called for each trial, on every render of it and whenever the mark store
   *  reads its targets, and its targets are that trial's own.
   *
   *  Declare a target from the first render, with its `ref` still empty if its
   *  element has not mounted, and a `content` of 0 by 0 if that is measured from
   *  the element: the overlay asks again when the ref attaches. A target left out
   *  until its element mounts is not asked for again until the trial next renders.
   *
   *  `config` is the trial's as it ran: an auto path the instrument reported (`RenderContext.reportAuto`) reads at
   *  the value it reported, so a mark snapshots and is judged stale against it.
   *
   *  An instrument that declares `canvas` names it as a target with a `CanvasAnnotationTarget`; one that declares
   *  none and does so throws. */
  targets: (
    state: TS,
    config: TC,
    trial: TrialInfo,
  ) => readonly (AnnotationTarget | CanvasAnnotationTarget)[];
  /** Which annotation tools the lab's rail offers. The rail is shared, so it
   *  carries every tool any annotating instrument asks for, in the kit's own
   *  order; an instrument that leaves this unset asks for all of them. */
  tools?: readonly AnnotationToolId[];
  meaning?: AnnotationMeaning;
  /** An instrument replacing this one under a live trial must pass the same
   *  object: the trial keeps the marks it loaded from the first. */
  storage?: AnnotationStorage;
  /** Fires after every finished export, labkit's own chrome included. A
   *  notification, not an interception: a host wanting its own flow calls
   *  `capture()` from its own UI, which is the surface the chrome uses. */
  onCapture?: (result: CaptureResult) => void;
  /** Defaults to `'exclusive'`: selecting a mark in one target clears the
   *  selection in every other. */
  selection?: AnnotationSelectionMode;
}

/** A persisted mark set. Versioned by this arc rather than by labkit's
 *  document migrations, which only ever reach top-level document sections and
 *  never into a trial's state. */
export interface SerializedMarkStore {
  version: 1;
  /** One serialized scene per target that has ever held a mark. */
  scenes: Record<string, unknown>;
  /** The marks' undo history, so Undo and Redo survive a reload. Absent in a
   *  mark set saved before it was kept, which loads with nothing to undo. */
  history?: SerializedMarkHistory;
}

/** One mark, as `AnnotationsApi.paintedMarks` hands it over. */
export interface PaintedMark {
  mark: PaintableMark;
  style: MarkStyle;
}

/** Everything a host can ask or tell labkit about the marks on its targets. */
export interface AnnotationsApi {
  /** The scene a target's marks live in, created on first ask. One per target
   *  because a pane's hit-test, marquee and paint walk the whole scene they
   *  are given: a shared one would put a neighbour's marks under the pointer. */
  openScene(target: string): MarkScene;
  /** The targets the instrument declares, in declaration order. Chrome needs
   *  the list and cannot get it from the capability, which wants instrument
   *  state the chrome context does not carry. */
  targets(): readonly AnnotationTargetInfo[];
  get(id: string): Annotation | undefined;
  /** Every mark matching the filters, in scene order. Omit `q` for all. */
  query(q?: AnnotationQuery): Annotation[];
  /** Marks whose bounds contain `pt`, topmost first. `tol` widens the hit in
   *  fractions, so a hairline mark stays reachable. */
  hitTest(target: string, pt: FracPoint, tol?: number): Annotation[];
  /** Marks wholly inside `box` — a marquee, not a brush. */
  within(target: string, box: FracRect): Annotation[];
  /** Whether `a`'s position still describes the picture `config` produces. */
  isStale(a: Annotation, config: unknown): boolean;
  /** The marks the user currently has selected, across every target, as
   *  annotation ids. Every one resolves through `get`. */
  selection(): readonly string[];
  /** Replace the selection. An id naming a target or a mark that is not
   *  there is dropped, the way `update` and `remove` ignore one. Under an
   *  `'exclusive'` selection, so is every id outside the first id's target. */
  setSelection(ids: readonly string[]): void;
  /** Fires after every mutation *and* after a selection change — weasel keeps
   *  a canvas's selection on the scene, so both already arrive on this one
   *  channel. A selection change touching several targets is one event. No
   *  delta: re-query, and re-read `selection()`. */
  subscribe(fn: () => void): () => void;
  /** Counts the notifications `subscribe` has sent: a snapshot that moves with every change, including one made
   *  before a reader subscribed. */
  version(): number;

  /** Whether the last mark change on any target can be taken back. Weasel
   *  history is the authority; this only decides *which* target's. */
  canUndo(): boolean;
  canRedo(): boolean;
  /** Take back the most recent mark change, wherever it was made. */
  undo(): boolean;
  redo(): boolean;
  /** When the change `undo` would take back was made, as `editStamp` stamps it; `undefined` with none. For
   *  ordering mark changes against a trial's other undo history. */
  undoStamp(): number | undefined;
  /** When the change `redo` would make again was first made; `undefined` with none. */
  redoStamp(): number | undefined;
  /** Drop every mark change `redo` could make again, as a new change elsewhere in the trial does. */
  dropRedo(): void;

  /** A target's marks as its pane paints them, in scene order: geometry in
   *  the target's content box, each with the style its status and staleness
   *  resolve to. For a painter outside the pane — an overview. */
  paintedMarks(target: string): PaintedMark[];

  /** Export a target's picture with its marks on it. Rejects on an id the
   *  instrument does not declare. */
  capture(target: string, opts?: CaptureOptions): Promise<CaptureResult>;

  add(init: AnnotationInit, config?: unknown): string;
  /** Patch a mark. Updates carrying the same `coalesceKey`, one after another, are one undo step, across every
   *  target they land on: a slider dragged across the width of a selection spanning two panes. */
  update(id: string, patch: AnnotationPatch, opts?: { coalesceKey?: string }): void;
  setMeta(id: string, meta: unknown): void;
  remove(id: string): void;

  /** A JSON-safe snapshot for `record.state`. */
  toJSON(): SerializedMarkStore;
}
