/**
 * The drags that author a sequence: a message from one lifeline to another
 * (or back to itself), a note spanning the lifelines dragged across, and a
 * fragment wrapping the rows dragged across. Each previews what it would add
 * as gesture chrome and, on release, hands one edit of the root's data to the
 * commit, by default one undo entry in the scene.
 */
import { defineAction, resolveParams, type Action, type InvocationCtx, type OngoingOverlay, type Vec2, type AnyScene } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { SEQ_ARROWS, insertMessage, seqArrowNamed, insertNote, wrapSteps, type SeqArrow } from './authorSteps';
import { columnNear, sequenceAt, sequenceHitOf, slotNear, type SequenceHit } from './authorPlace';
import { hasId, placeOf, sameList, stepListOf } from './edit';
import { noteAt } from './authorActions';
import { proposedLayout, sequenceCommitOf, type SequenceEditOptions } from './commit';
import { freshSeqId } from './author';
import { SEQ } from './metrics';
import type { SeqFragment, SequenceData, StepPlace } from './types';
import type { DrawMessageParams, WrapFragmentParams } from '../actionParamSchema';
import { SEQUENCE_FRAGMENT_PARAMS, SEQUENCE_MESSAGE_PARAMS } from './authorParams';

/** The action a Message tool's drag runs. */
export const DRAW_MESSAGE_ACTION_ID = 'diagram.sequence.drawMessage';
/** The action a Note tool's drag runs. */
export const DRAW_NOTE_ACTION_ID = 'diagram.sequence.drawNote';
/** The action a Fragment tool's drag runs. */
export const WRAP_FRAGMENT_ACTION_ID = 'diagram.sequence.wrapFragment';

/** What a drag proposes with the pointer at a point: the edit, and the chrome previewing it. */
interface Proposal { data: SequenceData; label: string; overlay: OngoingOverlay[] }

/** Builds a drag's proposal from its press, the pointer now, and its params: its binding's, its tool's options over them. */
type Slot = NonNullable<ReturnType<typeof slotNear>>;
type Plan<P> = (
  press: SequenceHit, now: SequenceHit, slot: Slot, source: string | undefined, params: Readonly<Partial<P>>, scene: AnyScene,
) => Proposal | null;

function slotAnchor(hit: SequenceHit, place: StepPlace): (data: SequenceData) => StepPlace | null {
  const step = stepListOf(hit.data.steps, place.parent)?.[place.index];
  if (step !== undefined && hasId(step)) {
    const id = step.id;
    return (data) => placeOf(data.steps, id);
  }
  return (data) => {
    const list = stepListOf(data.steps, place.parent);
    if (list === null) return null;
    const index = step === undefined ? list.length : list.indexOf(step);
    return index < 0 ? null : { parent: place.parent, index };
  };
}

/** An ongoing action over the root a press lands on, proposing `plan` as the pointer moves and committing it on release. */
function authorDrag<P>(id: string, label: string, opts: SequenceEditOptions, plan: Plan<P>, params?: Action['params']): Action {
  const commit = sequenceCommitOf(opts);
  return defineAction<string, P>({
    id, label, group: 'diagram', requires: ['scene'], ...(params ? { params } : {}),
    invoker: {
      timing: 'ongoing',
      start(ctx, binding) {
        const scene = ctx.deps.scene as AnyScene | undefined;
        const start = ctx.drag?.start ?? { x: ctx.world.x, y: ctx.world.y };
        const press = scene === undefined ? null : sequenceAt(scene, start);
        if (scene === undefined || press === null) return {};
        const slot = slotNear(press.root, press.local.y);
        if (slot === null) return {};
        const anchor = slotAnchor(press, slot.place);
        const source = columnNear(press.root, press.local.x)?.id;
        const rootId = press.root.id;
        const born = scene.incarnation(rootId as never);
        let deps = ctx.deps;
        let proposal: Proposal | null = null;
        let last: Vec2 = start;
        const planAt = (at: Vec2, given: Readonly<Partial<P>>): Proposal | null => {
          const live = deps.scene as AnyScene | undefined;
          // Another root that has taken the pressed one's id is not what the drag is over.
          if (live === undefined || live.incarnation(rootId as never) !== born) return null;
          const now = sequenceHitOf(live, rootId, at);
          if (now === null) return null;
          const place = anchor(now.data);
          if (place === null) return null;
          const currentSlot = now.root.geometry.slots.find((s) => sameList(s.place.parent, place.parent) && s.place.index === place.index);
          if (currentSlot === undefined) return null;
          const next = plan({ ...now, local: press.local }, now, currentSlot, source, given, live);
          return next?.data === now.data ? null : next;
        };
        const none: Partial<P> = {};
        const propose = (at: Vec2, live: InvocationCtx) => {
          last = at;
          deps = { ...ctx.deps, ...live.deps };
          proposal = planAt(at, { ...none, ...resolveParams(binding?.params), ...live.params });
        };
        const land = (done: Proposal | null) => {
          if (done === null) return;
          commit({ id: rootId, data: done.data, label: done.label }, { deps });
        };
        return {
          kind: id,
          onMove(move) { propose({ x: move.world.x, y: move.world.y }, move); },
          overlay: () => proposal?.overlay ?? null,
          onEnd(end, reason) {
            if (reason === 'commit') propose({ x: end.world.x, y: end.world.y }, end);
            const done = proposal;
            proposal = null;
            if (reason === 'commit') land(done);
          },
          replay(replayed) { land(planAt(last, replayed)); },
        };
      },
    },
    enabled: () => true as const,
  });
}

/** World point `x`, `y` of `hit`'s frame. */
const world = (hit: SequenceHit, x: number, y: number): Vec2 => hit.root.toWorld(x, y);

/** `params.arrow` as an arrow: a name in `SEQ_ARROWS`, an arrow of its own, else a call. */
const arrowOf = (params: Readonly<DrawMessageParams>): SeqArrow =>
  typeof params.arrow === 'object' && params.arrow !== null ? params.arrow : seqArrowNamed(params.arrow ?? 'sync') ?? SEQ_ARROWS.sync;

/**
 * The Message tool's drag: from the lifeline nearest the press to the one
 * nearest the release, inserted at the row slot nearest the press, drawn with
 * `params.arrow`. Released back on its own lifeline, it is a self-message.
 */
export function createDrawMessageAction(opts: SequenceEditOptions = {}): Action {
  return authorDrag<DrawMessageParams>(DRAW_MESSAGE_ACTION_ID, 'Draw message', opts, (press, now, slot, source, params, scene) => {
    const from = press.root.geometry.columns.find((column) => column.id === source);
    const to = columnNear(now.root, now.local.x);
    if (from === undefined || to === null) return null;
    const data = insertMessage(press.data, { from: from.id, to: to.id, at: slot.place, arrow: arrowOf(params) });
    const id = freshSeqId(press.data, 'm');
    const m = proposedLayout(scene, press.root.id, data, opts).messages.find((message) => message.id === id);
    if (m === undefined) return null;
    const points = m.loopY !== undefined
      ? [world(press, m.x1, m.y), world(press, m.x1 + SEQ.loopWidth, m.y), world(press, m.x1 + SEQ.loopWidth, m.loopY), world(press, m.x2, m.loopY)]
      : [world(press, m.x1, m.y), world(press, m.x2, m.y)];
    return { data, label: 'Add message', overlay: [{ kind: 'polyline', points, role: 'connector' }] };
  }, SEQUENCE_MESSAGE_PARAMS);
}

/** A box's outline as a closed run of world points. */
const outline = (hit: SequenceHit, { x, y, width, height }: Rect): Vec2[] =>
  [world(hit, x, y), world(hit, x + width, y), world(hit, x + width, y + height), world(hit, x, y + height), world(hit, x, y)];

/** The lifelines from `from` to `to`, either way round, less any between them whose head is created below `slot`. */
function crossed(hit: SequenceHit, from: string, to: string, slot: Slot): readonly [string, ...string[]] {
  const { columns, heads } = hit.root.geometry;
  const ids = columns.map((c) => c.id);
  const [lo, hi] = [ids.indexOf(from), ids.indexOf(to)].sort((a, b) => a - b) as [number, number];
  const later = new Set(heads.filter((h) => h.box.y > slot.y).map((h) => h.id));
  return [ids[lo]!, ...ids.slice(lo + 1, hi).filter((id) => !later.has(id)), ids[hi]!];
}

/**
 * The Note tool's drag: a note over every lifeline from the one nearest the
 * press to the one nearest the release, on the row slot nearest the press. A
 * lifeline between them that starts below that row is left out.
 * Released on the lifeline it started on, it lands as a click there would.
 */
export function createDrawNoteAction(opts: SequenceEditOptions = {}): Action {
  return authorDrag(DRAW_NOTE_ACTION_ID, 'Draw note', opts, (press, now, slot, source, _params, scene) => {
    const from = press.root.geometry.columns.find((column) => column.id === source);
    const to = columnNear(now.root, now.local.x);
    if (from === undefined || to === null) return null;
    const data = from.id === to.id
      ? noteAt(press, now.local.x, press.local.y, slot)
      : insertNote(press.data, { over: crossed(press, from.id, to.id, slot), at: slot.place });
    if (data === press.data) return null;
    const id = freshSeqId(press.data, 'n');
    const box = proposedLayout(scene, press.root.id, data, opts).notes.find((note) => note.id === id)?.box;
    if (box === undefined) return null;
    return { data, label: 'Add note', overlay: [{ kind: 'polyline', points: outline(press, box), role: 'insert' }] };
  });
}

const FRAGMENT_TYPES: ReadonlySet<string> = new Set<SeqFragment['type']>(['loop', 'alt', 'opt', 'par', 'critical', 'break', 'region']);

/**
 * The Fragment tool's drag: a fragment of `params.type` (default `loop`)
 * wrapping the rows between the slot nearest the press and the slot in the
 * same list nearest the pointer. A still release wraps nothing, leaving an
 * empty fragment to drag rows into.
 */
export function createWrapFragmentAction(opts: SequenceEditOptions = {}): Action {
  return authorDrag<WrapFragmentParams>(WRAP_FRAGMENT_ACTION_ID, 'Wrap in fragment', opts, (press, now, first, _source, params, scene) => {
    const last = slotNear(press.root, now.local.y, (place) => sameList(place.parent, first.place.parent)) ?? first;
    const type = params.type !== undefined && FRAGMENT_TYPES.has(params.type) ? params.type : 'loop';
    const data = wrapSteps(press.data, first.place.parent, first.place.index, last.place.index, { type });
    const id = freshSeqId(press.data, 'f');
    const box = proposedLayout(scene, press.root.id, data, opts).fragments.find((fragment) => fragment.id === id)?.box;
    if (box === undefined) return null;
    return { data, label: 'Add fragment', overlay: [{ kind: 'polyline', points: outline(press, box), role: 'target' }] };
  }, SEQUENCE_FRAGMENT_PARAMS);
}
