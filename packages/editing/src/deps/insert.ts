/**
 * `useInsertDepSource` — wires the `insert` dep consumed by `insertAction`.
 *
 * `line`, `polygon`, `star`, and `pencil` receive the drag AABB from the insertAction invoker,
 * but `extras` may carry richer geometry (endpoints, center+radius+rotation, point trail).
 * `insertPreviewExtent` resolves the two into the node's real extent — the same resolution the
 * live preview and the reported gesture bounds use.
 */
import { getOwn } from '@weasel-js/registry';
import { useMemo, useRef, type RefObject } from 'react';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { InsertDep, InsertEnds, InsertExtras, InsertLive, PolygonGenerator, StarGenerator } from '@weasel-js/core/engine';
import { paletteColorAt, solid, solidStroke, strokeWith } from '@weasel-js/paint';
import { createLayerPlaneLookup, insertSite, minSizeOf, type LayerPlaneOf } from '@weasel-js/core';
import { poseDescriptorOf, createCommitSelectionOps, insertExtentInPlane, insertExtrasInPlane, insertPreviewExtent, isInsertPreviewDrawn, fromPlane, planeToPlane, rectToPlane } from '@weasel-js/core/engine';
import type { Scene, NodeId, OpsApplier, Op, InsertNodeFactories, InsertNodeFactory, InsertedNode, MinSize } from '@weasel-js/core';
import {
  rectPath,
  ellipsePath,
  regularPolygonPath,
  starPath,
  linePath,
  polylineFromPoints,
  schneiderFit,
  type PathFillRule,
  type PolygonPath, type Rect, type RectPath,
} from '@weasel-js/geom';
import type { Stroke, Fill } from '@weasel-js/paint';
import { DEFAULT_STROKE_WIDTH, type InsertStyle } from '../actions/insert/style';
import * as ops from '@weasel-js/core/ops';

interface LandingConversion {
  layer: string;
  across: ReturnType<typeof planeToPlane>;
}

type Hooks = Pick<InsertedNode, 'batch' | 'inserted'>;

interface Painted { fill?: Fill | null; stroke?: Stroke | null }

/** The paint a kit-built shape of `kind` is inserted with: its `style`, or for
 *  an insert carrying none (a tool declaring no style options), the next color
 *  of the kit palette, as a fill on a closed shape, a fill and a stroke on a
 *  pen path, and a stroke alone on a line or a pencil trail. A key the style
 *  leaves out stays off the node, which paints none of it. `seq` counts this
 *  canvas's inserts from 1. */
function paintOf(kind: string, style: InsertStyle | undefined, seq: number): Painted {
  if (!style) {
    const color = paletteColorAt(seq);
    if (kind === 'line' || kind === 'pencil') return { stroke: solidStroke(color, DEFAULT_STROKE_WIDTH) };
    if (kind === 'path') return { fill: { paint: solid(color) }, stroke: solidStroke(color, DEFAULT_STROKE_WIDTH) };
    return { fill: { paint: solid(color) } };
  }
  const out: Painted = {};
  if (style.fill !== undefined) out.fill = style.fill === null ? null : { paint: style.fill };
  if (style.stroke !== undefined) {
    out.stroke = style.stroke === null ? null : strokeWith(style.stroke, style.strokeWidth ?? DEFAULT_STROKE_WIDTH);
  }
  return out;
}

function withFillRule(data: unknown, rule: PathFillRule | undefined): unknown {
  const path = (data as { path?: object } | undefined)?.path;
  if (rule === undefined || path === undefined || !('fillRule' in path)) return data;
  return { ...(data as object), path: { ...path, fillRule: rule } };
}

/** The kinds {@link kitData} builds a node for with no factory. */
export const KIT_INSERT_KINDS: readonly string[] = Object.freeze([
  'rect', 'ellipse', 'line', 'polygon', 'star', 'path', 'pencil', 'image',
]);

/** What every kit-built node's data may carry besides its own: the insert's minimum size, added after the kind's data. */
interface KitDataCommon {
  /** The tool's minimum size for the node, from its extras (`minSizeOf`). */
  minSize?: MinSize;
}

/**
 * The data the `insert` dep builds for each of {@link KIT_INSERT_KINDS}, whichever branch builds it. Each return
 * below `satisfies` its kind's entry, so the two cannot drift, and the dev inspector's shape schemas are read from
 * this declaration.
 */
interface KitInsertData {
  rect: { path: RectPath } & Painted & KitDataCommon;
  ellipse: { path: PolygonPath } & Painted & KitDataCommon;
  /** A line paints no fill. */
  line: { path: PolygonPath; fill: null; stroke?: Stroke | null } & KitDataCommon;
  polygon: { path: PolygonPath; generator: PolygonGenerator } & Painted & KitDataCommon;
  star: { path: PolygonPath; generator: StarGenerator } & Painted & KitDataCommon;
  /** A pen path, with whatever extra data the tool's extras carry (a Spiro path's `representation`); an open one
   *  paints no fill. */
  path: { path: PolygonPath } & Painted & KitDataCommon & { readonly [extra: string]: unknown };
  /** A fitted trail, a polyline for a short one, or a box for a trail of one sample. */
  pencil: { path: PolygonPath | RectPath } & Painted & KitDataCommon;
  image: { image: { src: string; opacity?: number } } & KitDataCommon;
}

/** The kit's default data for a kind drawn as a box, or `null` for a kind it has none for. */
function boxKindData(
  kind: string,
  bounds: Rect,
  extras: InsertExtras,
  painted: (as?: string) => Painted,
): unknown {
  switch (kind) {
    case 'rect':
      // The rect path lives at the origin and the pose carries position:
      // `pathInPoseBox` rebases a rect path onto the pose box, so don't
      // double-count the position.
      return { path: rectPath(0, 0, bounds.width, bounds.height), ...painted() } satisfies KitInsertData['rect'];
    case 'ellipse':
      return { path: ellipsePath(bounds), ...painted() } satisfies KitInsertData['ellipse'];
    case 'path': {
      const e = extras as { path: PolygonPath; closed: boolean; data?: Readonly<Record<string, unknown>> };
      return { ...e.data, path: e.path, ...painted(), ...(e.closed ? {} : { fill: null }) } satisfies KitInsertData['path'];
    }
    case 'image': {
      // The bitmap is loaded + cached by `imageCache` keyed on `src`;
      // only the (serializable) `src` lives on the node.
      const e = extras as Partial<{ src: string; opacity: number }>;
      return { image: { src: e.src ?? '', ...(e.opacity !== undefined ? { opacity: e.opacity } : {}) } } satisfies KitInsertData['image'];
    }
    default:
      return null;
  }
}

function radialGenerator(geom: ReturnType<typeof insertPreviewExtent>['geometry']): PolygonGenerator | StarGenerator | undefined {
  if (geom.kind === 'polygon') return { kind: 'polygon', sides: geom.sides, rotation: geom.rotation };
  if (geom.kind === 'star') return {
    kind: 'star',
    points: geom.points,
    innerRadiusRatio: geom.outerRadius === 0 ? 0.5 : geom.innerRadius / geom.outerRadius,
    rotation: geom.rotation,
  };
  return undefined;
}

/** The data the kit builds for an insert of `kind` filling `extent`, or `null`
 *  for a box kind it has none for. */
function kitData(
  kind: string,
  extent: ReturnType<typeof insertPreviewExtent>,
  extras: InsertExtras,
  painted: (as?: string) => Painted,
  sourceGeometry: ReturnType<typeof insertPreviewExtent>['geometry'],
): unknown {
  const geom = extent.geometry;
  const generator = radialGenerator(sourceGeometry);
  switch (geom.kind) {
    case 'line':
      return { path: linePath(geom.a, geom.b), ...painted(), fill: null } satisfies KitInsertData['line'];
    case 'polygon':
      return { path: regularPolygonPath(geom.center, geom.radius, geom.sides, geom.rotation), generator, ...painted() };
    case 'star':
      return { path: starPath(geom.center, geom.outerRadius, geom.points, geom.innerRadius, geom.rotation), generator, ...painted() };
    case 'path':
      return { path: geom.path, ...(generator ? { generator } : {}), ...painted() };
    case 'pencil': {
      const samples = geom.samples as { x: number; y: number }[];
      if (samples.length >= 4) return { path: schneiderFit(samples, 2.0), ...painted() } satisfies KitInsertData['pencil'];
      if (samples.length >= 2) return { path: polylineFromPoints(samples), ...painted() } satisfies KitInsertData['pencil'];
      return { path: rectPath(0, 0, extent.bounds.width, extent.bounds.height), ...painted('rect') } satisfies KitInsertData['pencil'];
    }
    case 'box':
      return boxKindData(kind, extent.bounds, extras, painted);
    default:
      return null;
  }
}

/** Provides the `insert` dep, and the `insertLive` gesture state beside it, minting nodes into `scene` through
 *  `adapter` with `factories` in place of the kit's own. */
export function useInsertDepSource(
  scene: Scene<unknown, string, unknown>,
  adapter: OpsApplier,
  factories?: InsertNodeFactories,
): void {
  useInsertDepReads({ scene: () => scene, adapter: () => adapter, factories: () => factories });
}

interface InsertDepReads {
  scene(): Scene<unknown, string, unknown>;
  adapter(): OpsApplier;
  factories(): InsertNodeFactories | undefined;
}

export function useInsertDepReads(reads: InsertDepReads): void {
  const latest = useLatest(reads);
  const registry = useDepRegistry();
  const insertSeqRef = useRef(0);
  const liveRef = useRef<InsertLive>({ gesture: null });
  const cache = useMemo(() => ({
    registry,
    scenes: new WeakMap<Scene<unknown, string, unknown>, WeakMap<OpsApplier, InsertDep>>(),
  }), [registry]);
  useDepSource('insertLive', () => liveRef.current);
  useDepSource('insert', () => {
    const sc = latest.current.scene();
    const ad = latest.current.adapter();
    let byAdapter = cache.scenes.get(sc);
    if (!byAdapter) {
      byAdapter = new WeakMap();
      cache.scenes.set(sc, byAdapter);
    }
    let dep = byAdapter.get(ad);
    if (!dep) {
      dep = createInsertDep(sc, ad, () => latest.current.factories(), cache.registry, insertSeqRef);
      byAdapter.set(ad, dep);
    }
    return dep;
  });
}

type InsertRegistry = ReturnType<typeof useDepRegistry>;

function insertPlacement(
  sc: Scene<unknown, string, unknown>,
  readFactories: InsertDepReads['factories'],
  registry: InsertRegistry,
) {
  /** How the camera's world maps into each layer's, for a scene with parallax layers; null for one without. */
  const planes = () => {
    const view = registry.get('view');
    return view ? createLayerPlaneLookup(sc.layers, view.get()) : null;
  };
  /** Where an insert at `at`, in the camera's world, lands: each page is tested where it sits seen from there. */
  const site = (at?: { x: number; y: number }, parent?: string | null, planeOf: LayerPlaneOf | null = planes()) =>
    insertSite(sc, {
      at, into: registry.get('insertInto')?.get(), canDropInto: registry.get('canDropInto'),
      descriptor: poseDescriptorOf(registry.get('poseDescriptor')),
      ...(parent !== undefined ? { parent } : {}),
      ...(planeOf ? { planeOf } : {}),
    });
  const siteLayer: NonNullable<InsertDep['layer']> = (at) => site(at).layer;
  /** The node an insert numbered `seq` makes, with nothing minted or counted. A peek is quiet. */
  const nodeFor = (
    bounds: Parameters<NonNullable<InsertDep['build']>>[0],
    extras: InsertExtras,
    ends: InsertEnds | undefined,
    seq: number,
    quiet = false,
  ): ({ parent: NodeId | null; layer: string; pose: unknown; data: unknown } & Hooks) | null => {
    const kind = extras.kind;
    // The gesture was measured in the plane `ends.plane` maps into; the page it lands on is found from the camera's world.
    const edited = ends?.plane ?? null;
    const replay = ends?.replayLanding;
    const pinned = replay?.kind === 'pinned' ? replay.value as LandingConversion : undefined;
    const planeOf = pinned ? null : planes();
    const from = ends?.site ?? ends?.start ?? { x: bounds.x, y: bounds.y };
    const at = edited ? fromPlane(edited, from) : from;
    const landing = site(at, ends?.parent, planeOf);
    if (landing.refused) return null;
    const { parent, local } = landing;
    if (parent !== null && pinned && pinned.layer !== landing.layer) return null;
    const top = registry.get('insert');
    const named = pinned?.layer ?? (parent === null && top?.layer !== siteLayer ? top?.layer?.(at) : undefined);
    if (named !== undefined && !sc.layers.some((layer) => layer.id === named && !layer.locked)) return null;
    const layer = named ?? landing.layer;
    // A shape carried onto a layer of another plane than the one it was drawn in is stored in that plane's world.
    const across = pinned ? pinned.across : planeToPlane(edited, planeOf?.(layer) ?? null);
    if (replay?.kind === 'record') replay.record({ layer, across } satisfies LandingConversion);
    const style = (extras as { style?: InsertStyle }).style;
    const painted = (as: string = kind) => paintOf(as, style, seq);

    // The nascent node's extent — drag AABB reconciled with whatever
    // richer geometry `extras` carries.
    const drawn = insertPreviewExtent({ shape: kind, bounds, extras });
    // A drag that made nothing to draw (no area, a line of no length, a pencil short of two samples) makes no
    // node. Only a gesture's: a pen path or a paste arrives with no ends, and a straight one has no height.
    if (ends && !isInsertPreviewDrawn(drawn)) return null;
    const extent = across ? insertExtentInPlane(drawn, null, across) : drawn;
    const box = across ? rectToPlane(across, bounds) : bounds;
    const pose: unknown = extent.bounds;

    // Consumer factory wins over the kit default for this kind. It owns the node's
    // data + optional pose; the dep still supplies id/layer/op.
    const factories = readFactories() as Readonly<Record<string, InsertNodeFactory | undefined>> | undefined;
    const factory = factories ? getOwn(factories, kind) : undefined;
    if (factory) {
      const built = across ? factory(box, insertExtrasInPlane(extras, across), across) : factory(box, extras);
      if (built === null) return null;
      return { parent, layer, pose: local(built.pose ?? pose), data: built.data, batch: built.batch, inserted: built.inserted };
    }

    let data = kitData(kind, extent, extras, painted, drawn.geometry);
    if (data === null) {
      if (!quiet) {
        console.warn(
          `weasel insertDep: no factory for kind="${kind}", so nothing was inserted. ` +
          `Give <SceneCanvas insertNodeFactories={{ '${kind}': (bounds, extras) => ({ data }) }}> one.`,
        );
      }
      return null;
    }
    data = withFillRule(data, style?.fillRule);
    const min = minSizeOf(extras);
    if (min) data = { ...(data as object), minSize: min };
    return { parent, layer, pose: local(pose), data };
  };
  return { siteLayer, nodeFor };
}

function createInsertDep(
  sc: Scene<unknown, string, unknown>,
  ad: OpsApplier,
  readFactories: InsertDepReads['factories'],
  registry: InsertRegistry,
  insertSeqRef: RefObject<number>,
): InsertDep {
  const { siteLayer, nodeFor } = insertPlacement(sc, readFactories, registry);
  const make = (...args: Parameters<NonNullable<InsertDep['build']>>): ({ id: NodeId; ops: Op[] } & Hooks) | null => {
    const [bounds, extras, ends] = args;
    const made = nodeFor(bounds, extras, ends, insertSeqRef.current + 1);
    if (made === null) return null;
    insertSeqRef.current++;
    const { batch, inserted, ...node } = made;
    const id = sc.mintId();
    return {
      id, batch, inserted,
      ops: [ops.insert({ node: { id, kind: 'mark', ...node } as unknown as { id: string }, label: `Insert ${extras.kind}` })],
    };
  };
  const build: NonNullable<InsertDep['build']> = (...args) => {
    const made = make(...args);
    if (made === null) return null;
    const { id, ops: built, batch, inserted } = made;
    return {
      id, ops: built,
      ...(batch ? { batch: batch(String(id)) } : {}),
      ...(inserted ? { inserted: () => inserted(String(id), registry) } : {}),
    };
  };
  return {
    layer: siteLayer,
    build,
    peek(bounds, extras, ends) {
      const node = nodeFor(bounds, extras, ends, insertSeqRef.current + 1, true);
      return node && { kind: 'mark', parent: node.parent, layer: node.layer, pose: node.pose, data: node.data };
    },
    commit(bounds, extras, ends, select): NodeId | null {
      const built = make(bounds, extras, ends);
      if (built === null) return null;
      const label = `Insert ${extras.kind}`;
      const outcome: { applied: void | boolean } = { applied: undefined };
      const apply = () => { outcome.applied = ad.applyOps([...built.ops, ...createCommitSelectionOps(select, built.id, label)], label); };
      // An adapter whose `applyOps` keeps its own history records nothing in the batch.
      if (built.batch) sc.batch(label, apply, built.batch(String(built.id)));
      else apply();
      // Inserted only where the scene took it: an adapter that says it applied the batch to the scene is checked
      // against the scene, and one that records elsewhere and answers nothing is taken at its word.
      if (outcome.applied === false || (outcome.applied === true && sc.get(built.id) === undefined)) return null;
      // The node is in: a hook that throws after it (an editor that fails to open) is reported, not read as a
      // refused insert that would put the old selection back over the new node.
      try {
        built.inserted?.(String(built.id), registry);
      } catch (err) {
        console.error(`[weasel] insert: the "${extras.kind}" factory's inserted hook threw after the node was inserted.`, err);
      }
      return built.id;
    },
  };
}
