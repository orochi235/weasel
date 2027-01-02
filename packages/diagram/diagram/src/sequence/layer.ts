/**
 * What makes a sequence's parts grabbable: a head, a message or note, a
 * fragment's tab, a box's label strip, an activation bar, a destruction's
 * cross, and each end of a message, as regions over every sequence root in the scene.
 * The parts themselves take no press, so these regions are the only way in.
 */
import {
  composeAffordanceLayer,
  worldPoses,
  localToWorld,
  paintsLayer,
  targetTransformOf,
  worldToLocal,
  type Affordance,
  type AffordanceRegion,
  type ChromeState,
  type RectPose,
  type RenderLayer,
  type TargetTransform,
  type Vec2,
  type AnyScene,
} from '@weasel-js/core';
import { createPart } from '@weasel-js/registry';
import { keyedIndex } from '../keyedIndex';
import { escapeSeqId, seqPartId } from './partId';
import { partNodesOf, sequencePartIds } from './parts';
import { sequenceRootOf, type SequenceGeometry, type SequenceRootTrait } from './trait';
import { payloadOf } from '../payload';
import { rectContainsPoint, unionRects, type Rect } from '@weasel-js/geom';
import { SEQ } from './metrics';

/** The layer id the sequence regions are composed into. */
export const SEQUENCE_LAYER_ID = 'diagram-sequence';

/** The affordance kind a press on a sequence part reports. */
export const SEQUENCE_AFFORDANCE_KIND = `layer:${SEQUENCE_LAYER_ID}` as const;

/** What a press on a sequence part hands the sequence actions, as the hit's `payload`. */
export interface SequenceScratch {
  targetId: string;
  /** The sequence root's id. */
  root: string;
  /** A head, a message's, note's or fragment's row, one end of a message, a box, or a part drawn for lifeline marks. */
  part: 'head' | 'step' | 'end' | 'box' | 'mark';
  /** The participant's, step's, or box's id; for a mark's part, the part's id under the root (`act:0`). */
  id: string;
  end?: 'from' | 'to';
  /** The visible component to select when the part's body is outside the view. */
  painted?: string;
}

/** Read a sequence press's scratch back off the hit an action was handed. */
export function sequenceScratchOf(hit: unknown): SequenceScratch | null {
  const p = payloadOf(hit) as SequenceScratch | undefined;
  return p !== undefined && typeof p.root === 'string' && typeof p.id === 'string' && typeof p.part === 'string' ? p : null;
}

/** One root an edit may touch: its id, its world pose as the view shows it, and the geometry its parts were built with. */
export interface PlacedSequence {
  id: string;
  pose: RectPose;
  toLocal: (point: Vec2) => Vec2 | null;
  toWorld: (x: number, y: number) => Vec2;
  geometry: SequenceGeometry;
  /** The nodes drawing its parts, by the id each has under the root, as {@link partNodesOf} finds them. */
  nodes: () => ReadonlyMap<string, string>;
}

/**
 * Whether root `id` or any of its parts is locked. Every edit builds all of a
 * root's parts again, so one locked part holds the whole sequence as it stands.
 */
export function sequenceLocked(scene: AnyScene, id: string): boolean {
  if (scene.isLocked(id as never)) return true;
  for (const child of sequencePartIds(scene, id)) if (scene.isLocked(child)) return true;
  return false;
}

/** Every sequence root in `scene` that is neither hidden nor held by a lock on it or any of its parts. */
export function placedSequences(scene: AnyScene): PlacedSequence[] {
  return shownSequences(scene).filter((placed) => !sequenceLocked(scene, placed.id));
}

/** Saved geometry can name a destruction by the unescaped participant ID. */
function geometryWithPartKeys(root: SequenceRootTrait, nodes: () => ReadonlyMap<string, string>): SequenceGeometry {
  const { geometry, sequence } = root;
  if (geometry.marks === undefined || geometry.marks.length === 0) return geometry;
  const renamed = new Map<string, string>(sequence.participants.flatMap(({ id }) =>
    escapeSeqId(id) === id ? [] : [[`destroy:${id}`, seqPartId('destroy', id)] as const]));
  if (renamed.size === 0 || !geometry.marks.some(({ id }) => renamed.has(id))) return geometry;
  const legacy = geometry.marks.some(({ id }) => renamed.has(id) && !nodes().has(id));
  const marks = geometry.marks.map((mark) => {
    const id = renamed.get(mark.id);
    return id !== undefined && (legacy || !nodes().has(mark.id)) ? { ...mark, id } : mark;
  });
  return { ...geometry, marks };
}

/** Every sequence root in `scene` that is not hidden, bottom to top, those a lock holds included. */
export function shownSequences(scene: AnyScene): PlacedSequence[] {
  const out: PlacedSequence[] = [];
  const worldOf = worldPoses(scene);
  for (const node of scene.renderOrderNodes()) {
    const root = sequenceRootOf(node);
    if (root === null || scene.isHidden(node.id)) continue;
    const pose = worldOf(node.id) as RectPose;
    const frame = targetTransformOf(pose);
    let nodes: ReadonlyMap<string, string> | undefined;
    const parts = () => (nodes ??= partNodesOf(scene, node.id));
    out.push({
      id: node.id, pose, geometry: geometryWithPartKeys(root, parts), nodes: parts,
      toWorld: (x, y) => localToWorld(frame, pose.x + x, pose.y + y),
      toLocal: (point) => {
        const local = worldToLocal(frame, point.x, point.y);
        return local === null ? null : { x: local.x - pose.x, y: local.y - pose.y };
      },
    });
  }
  return out;
}

/** Half the height a message's line takes a press across. */
const REACH = 6;
/** Half an end handle's side. */
const END = 7;

/** The rect a message takes a press in: its line, loop, text, and number, less those `shows` says no to; `null` for none. */
export function messageReach(m: SequenceGeometry['messages'][number], shows: (part: 'line' | 'text' | 'number') => boolean = () => true): Rect | null {
  const x0 = Math.min(m.x1, m.x2);
  const x1 = m.loopY !== undefined ? m.x1 + SEQ.loopWidth : Math.max(m.x1, m.x2);
  const line = { x: x0, y: m.y - REACH, width: x1 - x0, height: (m.loopY ?? m.y) - m.y + REACH * 2 };
  return unionRects([
    ...(shows('line') ? [line] : []), ...(m.text && shows('text') ? [m.text] : []), ...(m.number && shows('number') ? [m.number.box] : []),
  ]);
}

function region(id: string, r: Rect, offset: Vec2, scratch: SequenceScratch, cursor: string): AffordanceRegion {
  return {
    id, targetId: scratch.root,
    shape: { kind: 'rect', x: offset.x + r.x, y: offset.y + r.y, width: r.width, height: r.height },
    cursor: cursor as never,
    strength: 'exclusive', claimedKinds: ['pointer'], bind: () => ({ initialScratch: scratch }),
  };
}

const sceneOrder = createPart((nodes: readonly { id: string }[]) =>
  new Map(nodes.map(({ id }, index) => [id, index])));

/** A part's place in the asking view's paint order, or no place when it is not drawn. */
function paintRanks(scene: AnyScene, state: ChromeState, all: readonly PlacedSequence[]): ReadonlyMap<string, number> {
  const drawn = state.drawnNow?.();
  const order = sceneOrder(scene.renderOrderNodes());
  const ranks = all.flatMap((root) => [...root.nodes().values()].flatMap((id) => {
    const node = scene.get(id as never);
    if (node === undefined || scene.isHidden(node.id) || !paintsLayer(state, node.layer) || drawn?.(node.id) === null) return [];
    return [{ id, layer: state.layerRank?.(node.layer) ?? 0, order: order.get(id) ?? -1 }];
  }));
  ranks.sort((a, b) => a.layer - b.layer || a.order - b.order);
  return new Map(ranks.map(({ id }, index) => [id, index]));
}

interface RankedRegion { region: AffordanceRegion; rank: number }
interface EndRegion extends RankedRegion { side: number }
interface RootRegions { parts: RankedRegion[]; ends: EndRegion[] }
interface PartPaint {
  rank: (key: string) => number;
  selection: (primary: string, keys: readonly string[]) => { painted?: string };
}

function messageRegions(
  m: SequenceGeometry['messages'][number], root: string, offset: Vec2, paint: PartPaint, out: RootRegions,
): void {
  const own = seqPartId('msg', m.id);
  const line = paint.rank(own);
  const textKey = `${own}/text`;
  const badge = [`${own}/number`, `${own}/number/text`];
  const text = paint.rank(textKey);
  const number = Math.max(...badge.map(paint.rank));
  const reach = messageReach(m, (part) => ({ line, text, number })[part] >= 0);
  const scratch: SequenceScratch = { targetId: root, root, part: 'step', id: m.id };
  if (reach !== null) {
    out.parts.push({ region: region(`${root}/${own}`, reach, offset, { ...scratch, ...paint.selection(own, [textKey, ...badge]) }, 'ns-resize'), rank: Math.max(line, text, number) });
  }
  const side = m.loopY !== undefined ? [1, 1] as const : [m.x2 - m.x1, m.x1 - m.x2] as const;
  const ends = [['from', m.x1, m.y, side[0], '/cross:from'], ['to', m.x2, m.loopY ?? m.y, side[1], '/cross']] as const;
  for (const [end, x, y, toLine, suffix] of ends) {
    const cross = paint.rank(own + suffix);
    const rank = Math.max(line, cross);
    if (rank < 0) continue;
    const picked = paint.selection(own, [own + suffix]);
    if (cross >= 0) {
      const half = SEQ.cross * 0.4;
      const grip = { x: x - half, y: y - half, width: half * 2, height: half * 2 };
      out.parts.push({ region: region(`${root}/${own}${suffix}`, grip, offset, { ...scratch, ...picked }, 'ns-resize'), rank: cross });
    }
    const r = { x: x - END, y: y - END, width: END * 2, height: END * 2 };
    out.ends.push({
      region: region(`${root}/${own}/${end}`, r, offset, { ...scratch, ...picked, part: 'end', end }, 'crosshair'), side: toLine, rank,
    });
  }
}

/** The grips and paint ranks of one sequence's drawn parts. */
function rootRegions(placed: PlacedSequence, offset: Vec2, ranks: ReadonlyMap<string, number>): RootRegions {
  const out: RootRegions = { parts: [], ends: [] };
  const { id: root, geometry } = placed;
  const nodes = placed.nodes();
  const rankOf = (key: string) => ranks.get(nodes.get(key) ?? '') ?? -1;
  const selection: PartPaint['selection'] = (primary, keys) => {
    if (rankOf(primary) >= 0) return {};
    const top = keys.reduce((best, key) => rankOf(key) > rankOf(best) ? key : best, '');
    const painted = nodes.get(top);
    return painted === undefined ? {} : { painted };
  };
  const add = (part: SequenceScratch['part'], under: string, id: string, r: Rect, cursor: string, keys: string[]) => {
    const rank = Math.max(...keys.map(rankOf));
    if (rank >= 0) out.parts.push({ region: region(`${root}/${under}`, r, offset, { targetId: root, root, part, id, ...selection(under, keys) }, cursor), rank });
  };
  const body = (part: SequenceScratch['part'], key: string, id: string, grip: Rect, cursor: string) =>
    add(part, key, id, grip, cursor, [key, `${key}/text`]);
  for (const h of geometry.heads) body('head', seqPartId('head', h.id), h.id, h.box, 'ew-resize');
  for (const m of geometry.marks ?? []) add('mark', m.id, m.id, m.grip, 'default', [m.id]);
  for (const b of geometry.boxes ?? []) body('box', seqPartId('box', b.id), b.id, b.grip, 'default');
  for (const f of geometry.fragments ?? []) {
    const key = seqPartId('frag', f.id);
    const keys = nodes.has(`${key}/tab`) ? [`${key}/tab`, `${key}/type`] : [key];
    add('step', key, f.id, f.grip, 'ns-resize', keys);
  }
  for (const n of geometry.notes) body('step', seqPartId('note', n.id), n.id, n.box, 'ns-resize');
  for (const m of geometry.messages) messageRegions(m, root, offset, { rank: rankOf, selection }, out);
  return out;
}

interface DrawnRoot { placed: PlacedSequence; frame: TargetTransform; regions: () => RootRegions }

function drawnRoots(scene: AnyScene, all: readonly PlacedSequence[], state: ChromeState): DrawnRoot[] {
  const ranks = paintRanks(scene, state, all);
  return all.flatMap((placed) => {
    const origin = placed.toWorld(0, 0);
    const frame = targetTransformOf(state.boundsOf(placed.id));
    const offset = worldToLocal(frame, origin.x, origin.y);
    return offset === null ? [] : [{ placed, frame, regions: () => rootRegions(placed, offset, ranks) }];
  });
}

/**
 * The regions of `root` a press at (`wx`, `wy`) goes to one of: the message ends under it, else the parts. An end
 * standing on a destruction's cross would cover it whole, so the two share the press at the lifeline: the end takes it
 * on the side its line lies on, the cross on the other.
 */
function regionsUnder({ placed, frame, regions }: DrawnRoot, wx: number, wy: number): { hits: RankedRegion[]; rank: number } {
  const at = worldToLocal(frame, wx, wy);
  if (at === null) return { hits: [], rank: -1 };
  const holds = ({ shape }: AffordanceRegion) => shape.kind === 'rect' && rectContainsPoint(shape, at.x, at.y);
  const all = regions();
  const parts = all.parts.filter((part) => holds(part.region));
  const ends = all.ends.filter((e) => holds(e.region));
  const rank = Math.max(-1, ...parts.map((part) => part.rank), ...ends.map((end) => end.rank));
  if (ends.length === 0) return { hits: parts, rank };
  const marks = placed.geometry.marks ?? [];
  const cross = parts.find(({ region }) => marks.some((m) => m.id.startsWith('destroy:') && region.id === `${placed.id}/${m.id}`));
  if (cross === undefined || cross.region.shape.kind !== 'rect') return { hits: ends, rank };
  const { shape } = cross.region;
  const beside = at.x - (shape.x + shape.width / 2);
  const kept = ends.filter((e) => beside * e.side >= 0);
  return { hits: kept.length > 0 ? kept : [cross], rank };
}

const indexOf = createPart((scene: AnyScene): () => PlacedSequence[] | null =>
  keyedIndex(
    () => (typeof scene.getVersion === 'function'
      ? [scene.getVersion(), scene.overrides.getGeneration(), scene.scroll?.getGeneration() ?? 0] : undefined),
    () => shownSequences(scene),
  ));

/**
 * The affordance over every sequence's parts. A press goes to the topmost sequence, as the view paints them, with a
 * part under it, and there to a message's end before any other part.
 */
function createSequenceAffordance(scene: AnyScene): Affordance {
  const roots = (state: ChromeState) => drawnRoots(scene, indexOf(scene)() ?? shownSequences(scene), state);
  return {
    id: SEQUENCE_LAYER_ID,
    regions: (state) => roots(state).flatMap(({ placed, regions }) => {
      if (sequenceLocked(scene, placed.id)) return [];
      const { parts, ends } = regions();
      return [...parts, ...ends].map(({ region }) => region);
    }),
    regionsAt: (state, wx, wy) => {
      const top = roots(state).map((root) => ({ root, ...regionsUnder(root, wx, wy) }))
        .filter(({ rank }) => rank >= 0).sort((a, b) => b.rank - a.rank)[0];
      return top === undefined || sequenceLocked(scene, top.root.placed.id) ? [] : top.hits.map(({ region }) => region);
    },
  };
}

/** The composed layer, for `CanvasExtensionApi.registerLayer`. Register it last: the last registered is hit first. */
export function createSequenceLayer(scene: AnyScene): RenderLayer<unknown> {
  return composeAffordanceLayer(SEQUENCE_LAYER_ID, 'Sequence diagram parts', [createSequenceAffordance(scene)]) as unknown as RenderLayer<unknown>;
}
