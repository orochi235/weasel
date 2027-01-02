/**
 * Dragging a sequence's parts: a message or note to another row, a head to
 * another column, a message's end to another lifeline. Each drag previews the
 * parts it carries and, on release, hands one edit of the root's data to
 * `commit`, which by default replaces it in the scene as one undo entry.
 */
import { scenePoseFrame, worldPoses, type Action, type InvocationCtx, type OngoingHandle, type RectPose, type SurfaceContribution, type Vec2, type AnyScene } from '@weasel-js/core';
import { findStep, hasId, isInside, moveParticipant, moveStep, placeOf, reconnectMessage } from './edit';
import { intoSlot, nearestIndex, sequenceHitOf, slotNear } from './authorPlace';
import { flatSteps } from './columns';
import { proposedLayout, sequenceCommitOf, type SequenceDrawOptions, type SequenceEditOptions } from './commit';
import { SELECT_SEQUENCE_PART_ACTION_ID, selectSequencePartAction } from './select';
import { SEQUENCE_AFFORDANCE_KIND, SEQUENCE_LAYER_ID, placedSequences, createSequenceLayer, sequenceScratchOf, type PlacedSequence, type SequenceScratch } from './layer';
import { seqPartId } from './partId';
import { partNodesOf, sequencePartIds } from './parts';
import { sequencePartOf, sequenceRootOf, type SeqPartKind, type SeqPartTrait } from './trait';
import type { DiagramSceneData } from '../dataTypes';
import { messagePaths } from './specs';
import type { SeqMarkRef, SequenceData, StepPlace } from './types';

/** The action that drags a sequence part. */
export const DRAG_SEQUENCE_ACTION_ID = 'diagram.sequence.drag';
/** The action that absorbs the rest of a press on a sequence part, so it reaches neither marquee nor pan. */
export const GRAB_SEQUENCE_ACTION_ID = 'diagram.sequence.grab';

/** What a drag captured at its press, read-only after. */
interface Press {
  scratch: SequenceScratch;
  scene: AnyScene;
  root: PlacedSequence;
  data: SequenceData;
  /** The press in the root's own frame, read once, so a container scrolled mid-drag leaves it on the part. */
  start: Vec2;
  /** The ids of the parts the drag carries. */
  carried: ReadonlyMap<string, Carried>;
}

/** A part a drag carries: its pose at the press, and which of its top and bottom edges move. */
interface Carried { pose: RectPose; edges: Edges; localize?: (pose: RectPose) => RectPose | null }
interface Edges { top: boolean; foot: boolean }
const WHOLE: Edges = { top: true, foot: true };

/** The steps a drag of step `id` moves: it, and for a fragment every step inside it. */
function stepsMoved(data: SequenceData, id: string): ReadonlySet<string> {
  const step = findStep(data.steps, id);
  const inner = step?.kind === 'fragment' ? [...flatSteps([step])] : [];
  return new Set([id, ...inner.flatMap((q) => (hasId(q) ? [q.id] : []))]);
}

/** The parts drawn for the step their `id` names; every other kind's names a participant or a box. */
const STEP_PARTS: ReadonlySet<SeqPartKind> = new Set<SeqPartKind>(['message', 'note', 'fragment', 'divider', 'number', 'text']);

/** What moves of `part` with the steps `steps`: an activation bar's ends each with what opened and closed it. */
function edgesMoved(part: SeqPartTrait, steps: ReadonlySet<string>): Edges {
  if (part.part === 'activation') {
    const moves = (ref: SeqMarkRef | undefined) => ref !== undefined
      && ('message' in ref ? steps.has(ref.message) : ref.place.parent !== null && steps.has(ref.place.parent.fragment));
    return { top: moves(part.marks?.[0]), foot: moves(part.marks?.[1]) };
  }
  const { target } = part;
  const step = target === undefined ? (STEP_PARTS.has(part.part) ? part.id : undefined)
    : 'step' in target ? target.step
    : 'fragment' in target ? target.fragment
    : undefined;
  const moved = step !== undefined && steps.has(step);
  return { top: moved, foot: moved };
}

/** What a press on `s` carries of `part`; `steps` is what a step press moves. */
function carries(s: SequenceScratch, part: SeqPartTrait, steps: ReadonlySet<string>): Edges | null {
  if (s.part === 'step') {
    const edges = edgesMoved(part, steps);
    return edges.top || edges.foot ? edges : null;
  }
  const whole = s.part === 'end' ? part.part === 'message' && part.id === s.id
    : s.part !== 'head' ? false
    : part.target !== undefined ? 'participant' in part.target && part.target.participant === s.id
    : part.id === s.id && ['head', 'lifeline', 'destroy', 'activation'].includes(part.part);
  return whole ? WHOLE : null;
}

/** The press as the scene stands now; `null` once its root is gone, or `born`, its `Scene.incarnation` at the press, names another. */
function pressOf(scene: AnyScene | undefined, scratch: SequenceScratch, start: Vec2, born: number | undefined): Press | null {
  if (scene?.incarnation(scratch.root as never) !== born) return null;
  const node = scratch === null ? undefined : scene?.get(scratch.root as never);
  const held = node === undefined ? null : sequenceRootOf(node);
  const root = scene === undefined || held === null ? undefined : placedSequences(scene).find((p) => p.id === scratch.root);
  if (scene === undefined || held === null || root === undefined) return null;
  const carried = new Map<string, Carried>();
  const steps = scratch.part === 'step' ? stepsMoved(held.sequence, scratch.id) : new Set<string>();
  const world = worldPoses(scene, 'document');
  const frames = scenePoseFrame(scene);
  for (const id of sequencePartIds(scene, scratch.root)) {
    const child = scene.get(id)!;
    const part = sequencePartOf(child);
    const edges = part === null ? null : carries(scratch, part, steps);
    if (edges === null) continue;
    const parent = child.parent === scratch.root ? child.parent : frames.frame(id);
    if (parent === null || parent === scratch.root) {
      carried.set(id, { pose: child.pose as RectPose, edges });
      continue;
    }
    const rootWorld = world(scratch.root as never);
    const parentWorld = world(parent);
    const pose = scene.composition.decompose(rootWorld, world(id)) as RectPose | null;
    if (pose !== null) carried.set(id, {
      pose, edges,
      localize: (next: RectPose) => scene.composition.decompose(parentWorld, scene.composition.compose(rootWorld, next)) as RectPose | null,
    });
  }
  return { scratch, scene, root, data: held.sequence, start, carried };
}

/**
 * Where a drag by `dy` puts the pressed step. The drag starts from the step's own place, its slot above or below,
 * whichever the press was nearer, so one that comes back leaves the step where it was, marks beside it included.
 */
function dropOf(p: Press, dy: number): StepPlace | null {
  const step = findStep(p.data.steps, p.scratch.id);
  const own = placeOf(p.data.steps, p.scratch.id);
  if (step === null || own === null) return null;
  const outside = (place: StepPlace) => !isInside(step, place.parent);
  const above = intoSlot(p.root, own, p.start.y, outside);
  const below = intoSlot(p.root, { ...own, index: own.index + 1 }, p.start.y, outside);
  if (above === null || below === null) return null;
  const from = Math.abs(above - p.start.y) <= Math.abs(below - p.start.y) ? above : below;
  return slotNear(p.root, from + dy, outside)?.place ?? null;
}

/** The data the drag leaves with the pointer at `at`, and what undo calls it. */
function proposed(p: Press, at: Vec2): { data: SequenceData; label: string } {
  const { geometry } = p.root;
  const local = p.root.toLocal(at);
  const { start } = p;
  if (local === null) return { data: p.data, label: '' };
  const { scratch } = p;
  if (scratch.part === 'box' || scratch.part === 'mark') return { data: p.data, label: '' };
  if (scratch.part === 'head') {
    const column = geometry.columns.find((c) => c.id === scratch.id);
    if (column === undefined) return { data: p.data, label: '' };
    const center = column.x + (local.x - start.x);
    const index = geometry.columns.filter((c) => c.x < center).length;
    return { data: moveParticipant(p.data, scratch.id, index), label: 'Move participant' };
  }
  if (scratch.part === 'end') {
    const message = findStep(p.data.steps, scratch.id);
    const own = message?.kind === 'message' ? geometry.columns.find((c) => c.id === message[scratch.end!]) : undefined;
    if (own === undefined) return { data: p.data, label: '' };
    const column = geometry.columns[nearestIndex(geometry.columns.map((c) => c.x), own.x + (local.x - start.x))]!;
    return { data: reconnectMessage(p.data, scratch.id, scratch.end!, column.id), label: 'Reconnect message' };
  }
  const place = dropOf(p, local.y - start.y);
  return place === null ? { data: p.data, label: '' } : { data: moveStep(p.data, scratch.id, place), label: 'Move step' };
}

/** A carried part's pose with the pointer at `at`: along the drag's axis, by the edges that move. */
function previewOf(p: Press, { pose, edges }: Carried, at: Vec2): RectPose {
  const local = p.root.toLocal(at);
  const { start } = p;
  if (local === null) return pose;
  const dx = local.x - start.x;
  const dy = local.y - start.y;
  if (p.scratch.part === 'head') return { ...pose, x: pose.x + dx };
  if (p.scratch.part !== 'step') return pose;
  if (edges.top && edges.foot) return { ...pose, y: pose.y + dy };
  if (edges.foot) return { ...pose, height: Math.max(0, pose.height + dy) };
  const y = Math.min(pose.y + dy, pose.y + pose.height);
  return { ...pose, y, height: pose.y + pose.height - y };
}

/** Where releasing an end drag at `at` would draw its message's line, loop, and crosses. */
function endPreview(p: Press, at: Vec2, opts: SequenceDrawOptions): ReadonlyMap<string, { pose: RectPose; data: DiagramSceneData; base: DiagramSceneData }> {
  const result = new Map<string, { pose: RectPose; data: DiagramSceneData; base: DiagramSceneData }>();
  if (p.scratch.part !== 'end') return result;
  const message = findStep(p.data.steps, p.scratch.id);
  const geometry = p.root.geometry.messages.find((m) => m.id === p.scratch.id);
  if (message?.kind !== 'message' || geometry === undefined) return result;
  const { data: sequence } = proposed(p, at);
  const lands = sequence === p.data ? geometry
    : proposedLayout(p.scene, p.scratch.root, sequence, opts).messages.find((m) => m.id === message.id) ?? geometry;
  const nodes = partNodesOf(p.scene, p.scratch.root);
  const original = messagePaths(geometry, message);
  const next = messagePaths(lands, message);
  for (const [index, part] of next.entries()) {
    const id = nodes.get(seqPartId('msg', message.id, part.suffix));
    const pose = id === undefined ? undefined : p.carried.get(id)?.pose;
    const data = p.scene.get(id as never)?.data as DiagramSceneData | undefined;
    if (id === undefined || pose === undefined || data?.diagram === undefined || !('mark' in data.diagram)) continue;
    const prior = original[index]!.box;
    result.set(id, {
      pose: { ...pose, ...part.box, x: pose.x + part.box.x - prior.x, y: pose.y + part.box.y - prior.y },
      base: data,
      data: { ...data, diagram: { ...data.diagram, mark: { ...data.diagram.mark, d: part.path } } },
    });
  }
  return result;
}

/** The `diagram.sequence.drag` action: an ongoing drag of whatever sequence part was pressed. */
export function createSequenceDragAction(opts: SequenceEditOptions = {}): Action {
  const commit = sequenceCommitOf(opts);
  return {
    id: opts.id ?? DRAG_SEQUENCE_ACTION_ID,
    label: 'Move sequence part',
    group: 'diagram',
    requires: ['scene'],
    eligible: { mode: 'normal' },
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const scratch = sequenceScratchOf(ctx.drag?.affordance);
        if (scratch === null) return {};
        const pressed = ctx.drag?.start ?? { x: ctx.world.x, y: ctx.world.y };
        const scene = ctx.deps.scene as AnyScene | undefined;
        const start = scene === undefined ? undefined : sequenceHitOf(scene, scratch.root, pressed)?.local;
        if (start === undefined) return {};
        const born = scene!.incarnation(scratch.root as never);
        const read = (live: InvocationCtx) => pressOf((live.deps.scene ?? ctx.deps.scene) as AnyScene | undefined, scratch, start, born);
        let p = read(ctx);
        if (p === null) return {};
        // Null until the pointer moves, so a still click commits nothing.
        let at: Vec2 | null = null;
        let open = true;
        let endpoints: ReturnType<typeof endPreview> | undefined;
        return {
          kind: 'diagram-sequence-drag',
          onMove(move: InvocationCtx): void {
            p = read(move);
            at = { x: move.world.x, y: move.world.y };
            endpoints = p === null ? undefined : endPreview(p, at, opts);
          },
          previewIds: () => (open && at !== null && p !== null ? [...p.carried.keys()] : null),
          previewPose: (id) => {
            const part = p?.carried.get(id);
            if (!open || at === null || p === null || part === undefined) return null;
            const pose = endpoints?.get(id)?.pose ?? previewOf(p, part, at);
            return part.localize === undefined ? pose : part.localize(pose);
          },
          previewData: (id) => {
            const shape = open ? endpoints?.get(id) : undefined;
            return shape && { base: shape.base, value: shape.data };
          },
          onEnd(end: InvocationCtx, reason: 'commit' | 'cancel'): void {
            open = false;
            if (reason !== 'commit' || at === null) return;
            const live = read(end);
            if (live === null) return;
            const next = proposed(live, { x: end.world.x, y: end.world.y });
            if (next.data !== live.data) commit({ id: scratch.root, data: next.data, label: next.label }, { deps: { ...ctx.deps, ...end.deps } });
          },
        };
      },
    },
    enabled: () => true as const,
  };
}

const grab: Action = {
  id: GRAB_SEQUENCE_ACTION_ID, label: 'Grab sequence part', group: 'diagram',
  invoker: { timing: 'immediate', run: () => {} }, enabled: () => true as const,
};

/**
 * Sequence editing, as one entry to pass as `ambient` — last, so a sequence
 * part wins over anything beside it. It carries the part layer and the drag.
 * Text is edited in place by the host's text editor, through
 * `foldSequenceText`.
 */
export function createDiagramSequenceContribution(opts: SequenceEditOptions & { scene: AnyScene }): SurfaceContribution {
  const actionId = opts.id ?? DRAG_SEQUENCE_ACTION_ID;
  const target = `affordance:${SEQUENCE_AFFORDANCE_KIND}` as const;
  return {
    id: 'weasel-diagram-sequence',
    eligibility: { claimed: [SEQUENCE_LAYER_ID] },
    layers: [createSequenceLayer(opts.scene)],
    actions: [createSequenceDragAction({ ...opts, id: actionId }), grab, selectSequencePartAction],
    bindings: [
      { spec: { kind: 'drag', target }, actionId, opts: { id: 'weasel-diagram-sequence.drag' } },
      { spec: { kind: 'pointerDown', target }, actionId: GRAB_SEQUENCE_ACTION_ID, opts: { id: 'weasel-diagram-sequence.pointerDown' } },
      { spec: { kind: 'click', target, mods: { shift: 'optional' } }, actionId: SELECT_SEQUENCE_PART_ACTION_ID, opts: { id: 'weasel-diagram-sequence.click' } },
    ],
  };
}
