import type { Affine, PathFillRule, PolygonPath, Rect } from '@weasel-js/geom';
import type { Paint } from '@weasel-js/paint';
import type { DragSample, WorldPoint } from '@weasel-js/routing';
import type { NodeId } from 'core/scene/types';
import type { Op } from 'core/ops/types';
import type { SceneBatchOptions } from 'core/scene/undoRecording/recorder';
import type { CommitSelection } from '../defaultCommitAdapter';
import type { PlaneMap } from 'core/viewport/parallax';

/** The style an insert is drawn with, as `extras.style` hands it to the `insert` dep. A key left out is the dep's
 *  own choice; `null` paints none of it. */
export interface InsertStyle {
  fill?: Paint | null;
  stroke?: Paint | null;
  strokeWidth?: number;
  fillRule?: PathFillRule;
}

/** What any insert's extras may carry beside its kind's own fields: a `minSize` the kit's factories keep as
 *  `data.minSize` so a resize holds to it, and the `style` they paint the node with. */
export interface InsertExtrasCommon {
  minSize?: { width: number; height: number };
  style?: InsertStyle;
}

/** The extras each of the kit's own insert kinds carries, which {@link InsertExtrasByKind} starts from. */
export interface KitInsertExtrasByKind {
  rect: { kind: 'rect' } & InsertExtrasCommon;
  ellipse: { kind: 'ellipse' } & InsertExtrasCommon;
  line: { kind: 'line'; a: WorldPoint; b: WorldPoint } & InsertExtrasCommon;
  polygon: { kind: 'polygon'; sides: number; rotation: number; center?: WorldPoint; radius?: number } & InsertExtrasCommon;
  star: {
    kind: 'star'; points: number; innerRadiusRatio: number; rotation: number; center?: WorldPoint; outerRadius?: number;
  } & InsertExtrasCommon;
  pencil: { kind: 'pencil'; samples: ReadonlyArray<DragSample> } & InsertExtrasCommon;
  text: { kind: 'text'; text?: string } & InsertExtrasCommon;
  /** The Group action's, asking a factory for the new group's `data` alone: the ids it groups, in paint order, with
   *  `bounds` the box their ink covers. No insert makes a node of this kind. */
  group: { kind: 'group'; members: readonly string[] } & InsertExtrasCommon;
  /** A finished path in world coords, as the pen tool commits one. `bounds`
   *  is its AABB. An open path takes no fill. `data` is laid under the path
   *  and paint on the node's data: the form the path was drawn from
   *  (`data.representation`), say. */
  path: {
    kind: 'path';
    path: PolygonPath;
    closed: boolean;
    data?: Readonly<Record<string, unknown>>;
  } & InsertExtrasCommon;
  image: {
    kind: 'image';
    src?: string;
    opacity?: number;
    /** Chrome-only: what the in-flight drag paints. Read by the overlay
     *  layer, ignored by the insert dep. */
    preview?: 'bitmap' | 'outline';
  } & InsertExtrasCommon;
}

/**
 * The extras each insert kind carries, by kind. Augment this interface to declare a kind of your own, the key its
 * `kind`:
 *
 * ```ts
 * declare module '@weasel-js/core' {
 *   interface InsertExtrasByKind {
 *     box: { kind: 'box'; label?: string } & InsertExtrasCommon;
 *   }
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Consumers augment this interface.
export interface InsertExtrasByKind extends KitInsertExtrasByKind {}

/**
 * Per-kind extra geometry passed to `InsertDep.commit`: one of the variants
 * {@link InsertExtrasByKind} declares, so a kind's extras carry the fields it
 * needs (line endpoints, polygon side count, star geometry, pencil sample
 * list) and an undeclared kind is a type error. A kind the kit builds no node
 * for needs a declaration and an entry in `<SceneCanvas insertNodeFactories>`,
 * or the insert is skipped. The sticky tool's extras are its `StickyStyle`
 * (`stickyNode.ts`) under `kind: 'sticky'`.
 *
 * `bounds` is still passed alongside as a useful AABB pose hint — factories
 * may use it as the node's pose even when richer geometry is available. Every
 * variant may carry a `minSize` and a `style` ({@link InsertExtrasCommon}).
 */
export type InsertExtras = InsertExtrasByKind[keyof InsertExtrasByKind];

/** The gesture an insert's bounds came from, in the same coordinates: `bounds`
 *  is the box `start` and `end` span, or with `fromCenter`, the box centered
 *  on `start` reaching `end`. A host whose bounds lose information on the
 *  way, a 3D one casting them onto a plane, reads the ends instead. */
export interface InsertEnds {
  start: { x: number; y: number };
  end: { x: number; y: number };
  /** The drag grew the shape out from `start`, its center, to `end`. */
  fromCenter?: boolean;
  /** The point that picked the container the gesture snapped and previewed in
   *  (`insertParent`): the press, carried along when the shape is moved
   *  mid-draw. A dep that picks a container picks it here; absent, at `start`. */
  site?: { x: number; y: number };
  /** The container the insert lands in, already chosen (`null` for the top of the tree): a replay from the
   *  last-operation panel pins the one its first commit landed in. A dep that picks containers uses it in place
   *  of picking one at `site`, and declines when it is gone or no longer admits the insert. */
  parent?: string | null;
  /** How the camera's world maps into the world the gesture was measured in, which `bounds`, the ends and `site`
   *  are in: the plane of the layer `layer` named at the press. Absent in the camera's own world. A dep that
   *  lands the node on a layer of another plane (a shape carried onto a page there) carries the shape into it. */
  plane?: PlaneMap;
  /** The insert dep's coordinate conversion for replay. The original commit can record it, and a replay supplies
   *  the recorded value back to the same dep. The action treats the value as opaque. */
  replayLanding?: { kind: 'record'; record: (value: unknown) => void } | { kind: 'pinned'; value: unknown };
  /** The host's own exact reading of an end a snap put where it is
   *  (`SnapOutcome.landing`), for a host that would otherwise recover it from
   *  the point to within rounding. Absent for an end no snap placed, or one a
   *  behavior or the kind's own geometry moved after it snapped. */
  landings?: { start?: unknown; end?: unknown };
}

/** The node an `insert` dep would make, less its id ({@link InsertDep.peek}). */
export interface InsertPeek {
  kind: string;
  parent: string | null;
  layer: string;
  pose: unknown;
  data: unknown;
}

/** Adapter dep for `insertAction`. The `extras` carry the active tool's kind
 *  + per-kind geometry. */
export interface InsertDep {
  /**
   * Materialise a new node from the given drag-rect bounds and typed
   * per-kind extras. Returns the new node's id, or `null` if the consumer
   * rejected the insert (e.g. sub-threshold bounds, unknown kind).
   */
  commit(
    bounds: Rect,
    extras: InsertExtras,
    /** Absent when no gesture made the bounds: a path the pen or spiro
     *  drew, or content a paste ingests. A click-place reads as a drag out
     *  from its center. */
    ends?: InsertEnds,
    /** The selection change to commit in the same undo entry as the node. A
     *  `commit` that applies ops appends `createCommitSelectionOps(select, id)` to
     *  them; one that applies none still sets the selection it names. */
    select?: CommitSelection,
  ): NodeId | null;
  /**
   * What `commit` would apply, unapplied: the new node's id and the ops that
   * insert it, for a caller that has more to put in the same undo step. The
   * pen joins two paths this way. Without it such a caller declines. The caller
   * applies the ops inside `scene.batch(label, apply, batch)` when `batch` is
   * set, and calls `inserted` once they have applied, as `commit` would.
   */
  build?(
    bounds: Rect,
    extras: InsertExtras,
    ends?: InsertEnds,
  ): { id: NodeId; ops: Op[]; batch?: SceneBatchOptions; inserted?: () => void } | null;
  /**
   * The node `build` would insert, made the same way and inserting nothing: no
   * id is minted and nothing counted per insert (the palette's step) advances.
   * It is the whole node less its id: its `kind`, the `parent` it lands under
   * (`null` for the top of the tree), its `layer`, the `pose` it would be stored
   * at, and its `data`. `null` when `build` would decline, or when the insert
   * makes more than one node. A preview runs the scene's quantize rule over it
   * and measures it where it lands, so it shows the shape where the release
   * will put it.
   */
  peek?(
    bounds: Rect,
    extras: InsertExtras,
    ends?: InsertEnds,
  ): InsertPeek | null;
  /** The scene layer `commit` puts a node pressed at `at` on (the camera's
   *  world). A covering dep's answer also guides delegated root inserts;
   *  a landing inside a container or page follows its parent's layer rules.
   *  A delegated root insert declines a missing or locked layer. An insert on a layer
   *  carrying `parallax` is dragged out in that plane's world, so `bounds`
   *  arrive there too. Omitted: the camera's world. */
  layer?(at?: { x: number; y: number }): string;
}

/**
 * What `editAnchorsAction` keeps a path symmetric under. Asked once at the
 * press, with the id of the path being edited; answer every transform of the
 * symmetry group except the identity, in world coordinates. Of those, the
 * ones the path is already its own image under are held through the drag:
 * each image of a dragged anchor or handle follows it, and one a transform
 * fixes stays where that transform allows.
 */
export interface PathSymmetryDep {
  transforms(id: string): readonly Affine[];
}

/** Where the `insert` dep puts what it makes. Read at each insert. A node
 *  goes onto the container's layer, with its pose made local to it when the
 *  scene composes frames; an id naming no container is the same as `null`. */
export interface InsertIntoDep {
  get(): string | null;
}

/** Holder for the insert gesture in flight in one input scope. `gesture` is
 *  `insertAction`'s own state, opaque to everything else, and `null` between
 *  gestures. A source must return the same object on every read. */
export interface InsertLive {
  gesture: unknown;
}
