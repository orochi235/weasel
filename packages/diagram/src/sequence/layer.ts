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
  targetTransformOf,
  worldToLocal,
  type Affordance,
  type AffordanceRegion,
  type ChromeState,
  type RectPose,
  type RenderLayer,
  type Vec2,
  type AnyScene,
} from '@weasel-js/core';
import { createPart } from '@weasel-js/registry';
import { keyedIndex } from '../keyedIndex';
import { sequenceRootOf, type SequenceGeometry } from './trait';
import { payloadOf } from '../payload';
import type { Rect } from '@weasel-js/geom';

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

/** One root an edit may touch: its id, its world pose, and the geometry its parts were built with. */
export interface PlacedSequence { id: string; pose: RectPose; toLocal: (point: Vec2) => Vec2 | null; toWorld: (x: number, y: number) => Vec2; geometry: SequenceGeometry }

/**
 * Whether root `id` or any of its parts is locked. Every edit builds all of a
 * root's parts again, so one locked part holds the whole sequence as it stands.
 */
export const sequenceLocked = (scene: AnyScene, id: string): boolean =>
  [id, ...scene.childrenOf(id as never)].some((n) => scene.isLocked(n as never));

/** Every sequence root in `scene` that is neither hidden nor held by a lock on it or any of its parts. */
export function placedSequences(scene: AnyScene): PlacedSequence[] {
  return collectSequences(scene, false);
}

export function collectSequences(scene: AnyScene, includeLocked: boolean): PlacedSequence[] {
  const out: PlacedSequence[] = [];
  const worldOf = worldPoses(scene, 'document');
  for (const node of scene.renderOrderNodes()) {
    const root = sequenceRootOf(node);
    if (root === null || scene.isHidden(node.id) || (!includeLocked && sequenceLocked(scene, node.id))) continue;
    const pose = worldOf(node.id) as RectPose;
    const frame = targetTransformOf(pose);
    out.push({
      id: node.id, pose, geometry: root.geometry,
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

/** The rect a message takes a press in: its line, its loop, and its text. */
export function messageReach(m: SequenceGeometry['messages'][number]): Rect {
  const x0 = Math.min(m.x1, m.x2);
  const x1 = m.loopY !== undefined ? m.x1 + 32 : Math.max(m.x1, m.x2);
  const y1 = (m.loopY ?? m.y) + REACH;
  const top = Math.min(m.y - REACH, m.text?.y ?? Infinity);
  const left = Math.min(x0, m.text?.x ?? Infinity);
  const right = Math.max(x1, m.text ? m.text.x + m.text.width : -Infinity);
  return { x: left, y: top, width: right - left, height: y1 - top };
}

function region(id: string, r: Rect, offset: Vec2, scratch: SequenceScratch, cursor: string): AffordanceRegion {
  return {
    id, targetId: scratch.root,
    shape: { kind: 'rect', x: offset.x + r.x, y: offset.y + r.y, width: r.width, height: r.height },
    cursor: cursor as never,
    strength: 'exclusive', claimedKinds: ['pointer'], bind: () => ({ initialScratch: scratch }),
  };
}

/** The regions for heads and rows, and the ones for message ends, which win wherever they overlap the rest. */
function regionsOf(all: readonly PlacedSequence[], state: ChromeState): { parts: AffordanceRegion[]; ends: AffordanceRegion[] } {
  const parts: AffordanceRegion[] = [];
  const ends: AffordanceRegion[] = [];
  for (const placed of all) {
    const { id: root, geometry } = placed;
    const origin = placed.toWorld(0, 0);
    const offset = worldToLocal(targetTransformOf(state.boundsOf(root)), origin.x, origin.y);
    if (offset === null) continue;
    const base = { targetId: root, root };
    for (const h of geometry.heads) parts.push(region(`${root}/head:${h.id}`, h.box, offset, { ...base, part: 'head', id: h.id }, 'ew-resize'));
    for (const m of geometry.marks ?? []) parts.push(region(`${root}/${m.id}`, m.grip, offset, { ...base, part: 'mark', id: m.id }, 'default'));
    for (const b of geometry.boxes ?? []) parts.push(region(`${root}/box:${b.id}`, b.grip, offset, { ...base, part: 'box', id: b.id }, 'default'));
    for (const f of geometry.fragments ?? []) parts.push(region(`${root}/frag:${f.id}`, f.grip, offset, { ...base, part: 'step', id: f.id }, 'ns-resize'));
    for (const n of geometry.notes) parts.push(region(`${root}/note:${n.id}`, n.box, offset, { ...base, part: 'step', id: n.id }, 'ns-resize'));
    for (const m of geometry.messages) {
      parts.push(region(`${root}/msg:${m.id}`, messageReach(m), offset, { ...base, part: 'step', id: m.id }, 'ns-resize'));
      const at = [['from', m.x1, m.y], ['to', m.x2, m.loopY ?? m.y]] as const;
      for (const [end, x, y] of at) {
        const r = { x: x - END, y: y - END, width: END * 2, height: END * 2 };
        ends.push(region(`${root}/msg:${m.id}/${end}`, r, offset, { ...base, part: 'end', id: m.id, end }, 'crosshair'));
      }
    }
  }
  return { parts, ends };
}

const indexOf = createPart((scene: AnyScene): () => PlacedSequence[] | null =>
  keyedIndex(
    () => (typeof scene.getVersion === 'function' ? [scene.getVersion()] : undefined),
    () => placedSequences(scene),
  ));

function regionsIn(scene: AnyScene, state: ChromeState) {
  return regionsOf(indexOf(scene)() ?? placedSequences(scene), state);
}

/** The composed layer, for `CanvasExtensionApi.registerLayer`. Register it last: the last registered is hit first. */
export function createSequenceLayer(scene: AnyScene): RenderLayer<unknown> {
  const parts: Affordance = { id: SEQUENCE_LAYER_ID, regions: (state) => regionsIn(scene, state).parts };
  const ends: Affordance = { id: `${SEQUENCE_LAYER_ID}-ends`, regions: (state) => regionsIn(scene, state).ends };
  return composeAffordanceLayer(SEQUENCE_LAYER_ID, 'Sequence diagram parts', [parts, ends]) as unknown as RenderLayer<unknown>;
}
