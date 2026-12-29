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
import { seqPartId } from './partId';
import { partNodesOf } from './parts';
import { sequencePartOf, sequenceRootOf, type SequenceGeometry } from './trait';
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
export const sequenceLocked = (scene: AnyScene, id: string): boolean =>
  scene.isLocked(id as never) || scene.childrenOf(id as never).some((child) =>
    sequencePartOf(scene.get(child)!) !== null && scene.isLocked(child));

/** Every sequence root in `scene` that is neither hidden nor held by a lock on it or any of its parts. */
export function placedSequences(scene: AnyScene): PlacedSequence[] {
  return shownSequences(scene).filter((placed) => !sequenceLocked(scene, placed.id));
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
    const geometry = root.geometry;
    const destroys = new Map(root.sequence.participants.map(({ id }) => [`destroy:${id}`, seqPartId('destroy', id)]));
    const known = new Set(destroys.values());
    const marks = geometry.marks?.map((mark) => {
      const id = known.has(mark.id) ? mark.id : destroys.get(mark.id) ?? mark.id;
      return id === mark.id ? mark : { ...mark, id };
    });
    out.push({
      id: node.id, pose, geometry: marks === undefined ? geometry : { ...geometry, marks }, nodes: () => (nodes ??= partNodesOf(scene, node.id)),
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

/** Whether this view draws a node: shown in the scene, on a layer the view paints, and at a level that draws it. */
function shownIn(scene: AnyScene, state: ChromeState): (id: string | undefined) => boolean {
  const drawn = state.drawnNow?.();
  return (id) => {
    const node = id === undefined ? undefined : scene.get(id as never);
    return node !== undefined && !scene.isHidden(node.id) && paintsLayer(state, node.layer) && drawn?.(node.id) !== null;
  };
}

/** A message end's region, and which side of its lifeline the message's line lies on. */
interface EndRegion { region: AffordanceRegion; side: number }
interface RootRegions { parts: AffordanceRegion[]; ends: EndRegion[] }

/** The regions of one root, each over a part `shown` says is drawn: heads and rows, and the message ends. */
function rootRegions(placed: PlacedSequence, offset: Vec2, shown: (id: string | undefined) => boolean): RootRegions {
  const parts: AffordanceRegion[] = [];
  const ends: EndRegion[] = [];
  const { id: root, geometry } = placed;
  const nodes = placed.nodes();
  const shows = (part: string) => shown(nodes.get(part));
  const add = (part: SequenceScratch['part'], under: string, id: string, r: Rect, cursor: string) => {
    parts.push(region(`${root}/${under}`, r, offset, { targetId: root, root, part, id }, cursor));
  };
  for (const h of geometry.heads) if (shows(seqPartId('head', h.id))) add('head', seqPartId('head', h.id), h.id, h.box, 'ew-resize');
  for (const m of geometry.marks ?? []) if (shows(m.id)) add('mark', m.id, m.id, m.grip, 'default');
  for (const b of geometry.boxes ?? []) if (shows(seqPartId('box', b.id))) add('box', seqPartId('box', b.id), b.id, b.grip, 'default');
  for (const f of geometry.fragments ?? []) {
    // Held by its type tab, or where it draws none (a region) by its box.
    if (shows(nodes.has(seqPartId('frag', f.id, '/tab')) ? seqPartId('frag', f.id, '/tab') : seqPartId('frag', f.id))) add('step', seqPartId('frag', f.id), f.id, f.grip, 'ns-resize');
  }
  for (const n of geometry.notes) if (shows(seqPartId('note', n.id))) add('step', seqPartId('note', n.id), n.id, n.box, 'ns-resize');
  for (const m of geometry.messages) {
    const own = seqPartId('msg', m.id);
    const reach = messageReach(m, (part) => shows(part === 'line' ? own : `${own}/${part}`));
    if (reach !== null) add('step', own, m.id, reach, 'ns-resize');
    if (!shows(own)) continue;
    // A self-message's loop lies right of both its ends.
    const side = m.loopY !== undefined ? [1, 1] as const : [m.x2 - m.x1, m.x1 - m.x2] as const;
    const at = [['from', m.x1, m.y, side[0]], ['to', m.x2, m.loopY ?? m.y, side[1]]] as const;
    for (const [end, x, y, toLine] of at) {
      const r = { x: x - END, y: y - END, width: END * 2, height: END * 2 };
      ends.push({ region: region(`${root}/${own}/${end}`, r, offset, { targetId: root, root, part: 'end', id: m.id, end }, 'crosshair'), side: toLine });
    }
  }
  return { parts, ends };
}

/** A root this view draws, with its regions read when asked for. */
interface DrawnRoot { placed: PlacedSequence; frame: TargetTransform; regions: () => RootRegions }

/** The roots this view draws, in the order it paints them. */
function drawnRoots(scene: AnyScene, all: readonly PlacedSequence[], state: ChromeState): DrawnRoot[] {
  const shown = shownIn(scene, state);
  const rank = (p: PlacedSequence) => state.layerRank?.(scene.get(p.id as never)!.layer) ?? 0;
  return all.filter((placed) => shown(placed.id)).sort((p, q) => rank(p) - rank(q)).flatMap((placed) => {
    const origin = placed.toWorld(0, 0);
    const frame = targetTransformOf(state.boundsOf(placed.id));
    const offset = worldToLocal(frame, origin.x, origin.y);
    return offset === null ? [] : [{ placed, frame, regions: () => rootRegions(placed, offset, shown) }];
  });
}

/**
 * The regions of `root` a press at (`wx`, `wy`) goes to one of: the message ends under it, else the parts. An end
 * standing on a destruction's cross would cover it whole, so the two share the press at the lifeline: the end takes it
 * on the side its line lies on, the cross on the other.
 */
function regionsUnder({ placed, frame, regions }: DrawnRoot, wx: number, wy: number): AffordanceRegion[] {
  const at = worldToLocal(frame, wx, wy);
  if (at === null) return [];
  const holds = ({ shape }: AffordanceRegion) => shape.kind === 'rect' && rectContainsPoint(shape, at.x, at.y);
  const all = regions();
  const parts = all.parts.filter(holds);
  const ends = all.ends.filter((e) => holds(e.region));
  if (ends.length === 0) return parts;
  const marks = placed.geometry.marks ?? [];
  const cross = parts.find((p) => marks.some((m) => m.id.startsWith('destroy:') && p.id === `${placed.id}/${m.id}`));
  if (cross === undefined || cross.shape.kind !== 'rect') return ends.map((e) => e.region);
  const beside = at.x - (cross.shape.x + cross.shape.width / 2);
  const kept = ends.filter((e) => beside * e.side >= 0);
  return kept.length > 0 ? kept.map((e) => e.region) : [cross];
}

const indexOf = createPart((scene: AnyScene): () => PlacedSequence[] | null =>
  keyedIndex(
    () => (typeof scene.getVersion === 'function'
      ? [scene.getVersion(), scene.overrides.getGeneration(), scene.scroll?.getGeneration() ?? 0] : undefined),
    () => placedSequences(scene),
  ));

/**
 * The affordance over every sequence's parts. A press goes to the topmost sequence, as the view paints them, with a
 * part under it, and there to a message's end before any other part.
 */
function createSequenceAffordance(scene: AnyScene): Affordance {
  const roots = (state: ChromeState) => drawnRoots(scene, indexOf(scene)() ?? placedSequences(scene), state);
  return {
    id: SEQUENCE_LAYER_ID,
    regions: (state) => roots(state).flatMap(({ regions }) => {
      const { parts, ends } = regions();
      return [...parts, ...ends.map((e) => e.region)];
    }),
    regionsAt: (state, wx, wy) => {
      for (const root of roots(state).reverse()) {
        const under = regionsUnder(root, wx, wy);
        if (under.length > 0) return under;
      }
      return [];
    },
  };
}

/** The composed layer, for `CanvasExtensionApi.registerLayer`. Register it last: the last registered is hit first. */
export function createSequenceLayer(scene: AnyScene): RenderLayer<unknown> {
  return composeAffordanceLayer(SEQUENCE_LAYER_ID, 'Sequence diagram parts', [createSequenceAffordance(scene)]) as unknown as RenderLayer<unknown>;
}
