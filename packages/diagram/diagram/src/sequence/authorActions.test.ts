import { ActionDisabledReason, RIGID_POSE_COMPOSITION, createScene, worldPoses, type ActionDeps, type InvocationCtx, type OngoingHandle, type RectPose, type Vec2 } from '@weasel-js/core';
import { describe, expect, it, vi } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { createAddMarkAction, createAddNoteAction, createAddParticipantAction } from './authorActions';
import { createDrawMessageAction, createDrawNoteAction, createWrapFragmentAction } from './authorDrags';
import { commitSequence } from './commit';
import { findStep, placeOf, setSequenceText } from './edit';
import { pagedScene } from '../offPage/pagedFixture';
import { SEQ_FIXTURE as data } from './fixture';
import { slotNear } from './authorPlace';
import { placedSequences } from './layer';
import { createSequenceDeleteAction, selectSequencePartAction } from './select';
import { sequenceSpecs } from './specs';
import { sequenceRootOf } from './trait';
import type { SequenceData } from './types';
import type { Action } from '@weasel-js/core';
import { DIAGRAM_THEMES } from '../theme/themes';
import { DIAGRAM_THEME_KEY } from '../theme/types';

const AT = { x: 40, y: 30 };
const KEYS = { alt: false, shift: false, meta: false, ctrl: false };

const sceneOf = (seq: SequenceData = data) => createScene<unknown, 'main', RectPose>({
  systemLayers: [{ id: 'main' }], initial: sequenceSpecs(seq, { id: 'seq', at: AT }) as never, registry: withDiagramRegistry(),
});
type Scene = ReturnType<typeof sceneOf>;

const geometry = (scene: Scene) => placedSequences(scene as never)[0]!.geometry;
const dataOf = (scene: Scene, id = 'seq') => sequenceRootOf(scene.get(id as never)!)!.sequence;
const col = (scene: Scene, id: string) => AT.x + geometry(scene).columns.find((c) => c.id === id)!.x;

function run(action: Action, deps: Record<string, unknown>, params: Record<string, unknown>) {
  const invoker = action.invoker!;
  if (invoker.timing !== 'immediate') throw new Error('expected an immediate invoker');
  return invoker.run(deps as ActionDeps, params);
}

function drag(action: Action, scene: Scene, press: Vec2, to: Vec2, params: Record<string, unknown> = {}) {
  const deps = { scene } as unknown as ActionDeps;
  const ctxAt = (p: Vec2) => ({ world: p, screen: p, modifiers: KEYS, deps, drag: { start: press, current: p, delta: { x: 0, y: 0 } } }) as unknown as InvocationCtx;
  const invoker = action.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = invoker.start(ctxAt(press), { params: () => params }) as OngoingHandle;
  handle.onMove?.(ctxAt(to));
  const overlay = handle.overlay?.();
  handle.onEnd?.(ctxAt(to), 'commit');
  return { handle, overlay };
}

describe('the Participant action', () => {
  it('adds a lifeline where the click falls, as one undo entry', () => {
    const scene = sceneOf();
    const before = scene.historyIndex();
    run(createAddParticipantAction(), { scene }, { world: { x: col(scene, 'a') - 30, y: AT.y + 60 }, kind: 'actor' });
    expect(dataOf(scene).participants.map((p) => p.id)).toEqual(['A1', 'a', 'b', 'c']);
    expect(scene.historyIndex()).toBe(before + 1);
    scene.undo();
    expect(dataOf(scene)).toEqual(data);
  });

  it('starts a sequence on empty canvas with its lifeline at the click', () => {
    const scene = sceneOf();
    run(createAddParticipantAction(), { scene }, { world: { x: 2000, y: 500 } });
    const roots = placedSequences(scene as never);
    expect(roots).toHaveLength(2);
    const fresh = roots.find((r) => r.id !== 'seq')!;
    expect(dataOf(scene, fresh.id)).toEqual({ participants: [{ id: 'P1', label: 'Participant 1' }], steps: [] });
    expect(fresh.toWorld(fresh.geometry.columns[0]!.x, 0).x).toBeCloseTo(2000, 0);
    scene.undo();
    expect(placedSequences(scene as never)).toHaveLength(1);
  });

  it('starts a sequence with its lifeline at the click in a theme set in a larger face', () => {
    const scene = sceneOf();
    const night = DIAGRAM_THEMES.night!;
    scene.doc.set(DIAGRAM_THEME_KEY, { ...night, id: 'big', font: { ...night.font, size: 24 } });
    run(createAddParticipantAction(), { scene }, { world: { x: 2000, y: 500 } });
    const fresh = placedSequences(scene as never).find((r) => r.id !== 'seq')!;
    expect(fresh.toWorld(fresh.geometry.columns[0]!.x, 0).x).toBeCloseTo(2000, 0);
    expect(fresh.toWorld(0, fresh.geometry.heads[0]!.box.y).y).toBeCloseTo(500, 0);
  });

  it('starts a sequence in a paged scene on the page under the click, where the click put it', () => {
    const scene = pagedScene([]);
    run(createAddParticipantAction(), { scene }, { world: { x: 300, y: 20 } });
    const root = scene.renderOrderNodes().find((n) => sequenceRootOf(n) !== null)!;
    expect(root.parent).toBe('p2');
    const fresh = placedSequences(scene as never)[0]!;
    expect(fresh.toWorld(fresh.geometry.columns[0]!.x, 0).x).toBeCloseTo(300, 0);
  });

  it('passes a click off every sequence when a host commit has no start', () => {
    const scene = sceneOf();
    expect(run(createAddParticipantAction({ commit: () => {} }), { scene }, { world: { x: 2000, y: 500 } })).toBe('pass');
  });
});

describe('the Message and Note actions', () => {
  it('draws a call for an arrow param naming an Object.prototype member', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    drag(createDrawMessageAction(), scene, { x: col(scene, 'a'), y }, { x: col(scene, 'c'), y: y + 10 }, { arrow: 'constructor' });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'message', from: 'a', to: 'c', line: 'solid', head: 'arrow' });
  });

  it('draws a self-message when released on its own lifeline, previewing its loop', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    const { overlay } = drag(createDrawMessageAction(), scene, { x: col(scene, 'c'), y }, { x: col(scene, 'c') + 5, y: y + 10 }, { arrow: 'reply' });
    expect(overlay).toMatchObject([{ kind: 'polyline', role: 'connector' }]);
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'message', from: 'c', to: 'c', line: 'dashed' });
  });

  it('reads its arrow from the tool options a drag carries, and replays with another as one undo entry', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    const before = scene.historyIndex();
    const { handle } = drag(createDrawMessageAction(), scene, { x: col(scene, 'a'), y }, { x: col(scene, 'b'), y });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'message', from: 'a', to: 'b', line: 'solid', head: 'arrow' });
    scene.undo();
    handle.replay?.({ arrow: 'async' });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'message', from: 'a', to: 'b', head: 'open', async: true });
    expect(scene.historyIndex()).toBe(before + 1);
  });

  it('replays a fragment drag with another type', () => {
    const scene = sceneOf();
    const slots = geometry(scene).slots;
    const { handle } = drag(createWrapFragmentAction(), scene, { x: col(scene, 'a'), y: AT.y + slots[0]!.y }, { x: col(scene, 'a'), y: AT.y + slots[1]!.y });
    const id = dataOf(scene).steps.find((s) => s.kind === 'fragment')!.id;
    expect(findStep(dataOf(scene).steps, id)).toMatchObject({ type: 'loop' });
    scene.undo();
    handle.replay?.({ type: 'par' });
    expect(findStep(dataOf(scene).steps, id)).toMatchObject({ type: 'par' });
  });

  it('hands a host commit the deps the drag started with, when its end carries none', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    const press = { x: col(scene, 'a'), y };
    const to = { x: col(scene, 'b'), y };
    const applyOps = () => {};
    const seen: unknown[] = [];
    const invoker = createDrawMessageAction({ commit: (_edit, ctx) => seen.push(ctx.deps.applyOps) }).invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const ctxAt = (p: Vec2, deps: unknown) => ({ world: p, screen: p, modifiers: KEYS, deps, drag: { start: press, current: p, delta: { x: 0, y: 0 } } }) as unknown as InvocationCtx;
    const handle = invoker.start(ctxAt(press, { scene, applyOps }), { params: () => ({}) }) as OngoingHandle;
    handle.onMove?.(ctxAt(to, {}));
    handle.onEnd?.(ctxAt(to, {}), 'commit');
    expect(seen).toEqual([applyOps]);
  });

  it('starts nothing off every sequence, so the press falls through', () => {
    const scene = sceneOf();
    const invoker = createDrawMessageAction().invoker as { start: (ctx: unknown) => OngoingHandle };
    const p = { x: 3000, y: 3000 };
    expect(invoker.start({ world: p, screen: p, modifiers: KEYS, deps: { scene } })).toEqual({});
  });

  it('drops a note over a lifeline, or beside it on the side clicked', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    run(createAddNoteAction(), { scene }, { world: { x: col(scene, 'b') + 2, y } });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'note', over: ['b'] });
    expect('side' in dataOf(scene).steps[0]!).toBe(false);
    run(createAddNoteAction(), { scene }, { world: { x: col(scene, 'b') + 40, y } });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'note', over: ['b'], side: 'right' });
  });

  it('preserves an intervening label edit when drawing a message', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    const press = { x: col(scene, 'a'), y };
    const ctxAt = (world: Vec2) => ({ world, screen: world, modifiers: KEYS, deps: { scene } }) as unknown as InvocationCtx;
    const invoker = createDrawMessageAction().invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('Expected an ongoing invoker');
    const handle = invoker.start(ctxAt(press), undefined);
    commitSequence(scene as never, 'seq', {
      ...data, participants: data.participants.map((p) => p.id === 'c' ? { ...p, label: 'Casey' } : p),
    }, 'Rename participant');
    const end = ctxAt({ x: col(scene, 'b'), y });
    handle.onMove?.(end);
    handle.onEnd?.(end, 'commit');
    expect(dataOf(scene).participants[2]?.label).toBe('Casey');
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'message', from: 'a', to: 'b' });
  });

  it.each([
    ['still', 0, 0],
    ['across the row below it', 1, 1],
  ])('wraps from the row pressed when a row above it grows mid-drag, the pointer moved %s', (_name, rows, held) => {
    const scene = sceneOf();
    const slots = geometry(scene).slots.filter((s) => s.place.parent === null);
    const from = slots.findIndex((s) => s.place.index === 3);
    const x = col(scene, 'a');
    const press = { x, y: AT.y + slots[from]!.y };
    const end = { x, y: AT.y + slots[from + rows]!.y };
    const ctxAt = (world: Vec2) => ({ world, screen: world, modifiers: KEYS, deps: { scene } }) as unknown as InvocationCtx;
    const invoker = createWrapFragmentAction().invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('Expected an ongoing invoker');
    const handle = invoker.start(ctxAt(press), undefined) as OngoingHandle;
    commitSequence(scene as never, 'seq', setSequenceText(data, { step: 'n1' }, 'one\ntwo\nthree\nfour\nfive\nsix\nseven\neight'), 'Edit text');
    handle.onEnd!(ctxAt(end), 'commit');
    const { steps } = dataOf(scene);
    expect(steps[3]).toMatchObject({ kind: 'fragment', id: 'f2', sections: [{ id: '0', steps: data.steps.slice(3, 3 + held) }] });
    expect(steps).toHaveLength(data.steps.length + 1 - held);
  });

  it('wraps nothing on a still press between marks', () => {
    const marks = [{ kind: 'activate', participant: 'a' }, { kind: 'activate', participant: 'b' }] as const;
    const scene = sceneOf({ ...data, steps: [data.steps[0]!, ...marks, data.steps[1]!] });
    const { slots } = geometry(scene);
    for (let y = slots[0]!.y; y < slots.at(-1)!.y; y += 4) {
      const at = { x: col(scene, 'a'), y: AT.y + y };
      const { place } = slotNear(placedSequences(scene as never)[0]!, y)!;
      drag(createWrapFragmentAction(), scene, at, at);
      const added = findStep(dataOf(scene).steps, 'f2');
      expect(added).toMatchObject({ sections: [{ steps: [] }] });
      expect(placeOf(dataOf(scene).steps, 'f2')).toEqual(place);
      scene.undo();
    }
  });

  it('previews a side note beside its lifeline', () => {
    const scene = sceneOf();
    const x = col(scene, 'b');
    const y = AT.y + geometry(scene).slots[0]!.y;
    const { overlay } = drag(createDrawNoteAction(), scene, { x, y }, { x: x + 25, y });
    const note = geometry(scene).notes.find((candidate) => candidate.id === 'n2')!;
    expect(overlay).toEqual([expect.objectContaining({
      points: expect.arrayContaining([{ x: AT.x + note.box.x, y: AT.y + note.box.y }]),
    })]);
    expect(AT.x + note.box.x).toBeGreaterThan(x);
  });

  it.each([
    ['rotated', { rotation: Math.PI / 2 }],
    ['mirrored', { transform: [-1, 0, 0, 1] }],
  ])('places a note on a sequence in a %s group', (_name, frame) => {
    const specs = sequenceSpecs(data, { id: 'seq', at: AT }).map((spec) =>
      spec.id === 'seq' ? { ...spec, parent: 'group' } : spec);
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), composition: RIGID_POSE_COMPOSITION,
      initial: [
        { id: 'group', kind: 'group', layer: 'main', pose: { x: 500, y: 100, width: 800, height: 600, ...frame } },
        ...specs,
      ] as never,
    });
    const root = placedSequences(scene as never)[0]!;
    const x = root.geometry.columns[1]!.x;
    const y = root.geometry.slots[0]!.y;
    run(createAddNoteAction(), { scene }, { world: root.toWorld(x, y) });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'note', over: ['b'] });
  });

  it('leaves a visible locked sequence alone when placing a participant', () => {
    const scene = sceneOf();
    const world = { x: col(scene, 'b'), y: AT.y + geometry(scene).slots[0]!.y };
    scene.setLocked('seq/msg:m1' as never, true);
    const start = vi.fn();
    run(createAddParticipantAction({ start }), { scene }, { world });
    expect(start).not.toHaveBeenCalled();
    expect(dataOf(scene)).toEqual(data);
  });

  it('edits nothing behind a sequence with a locked part', () => {
    const scene = sceneOf();
    for (const spec of sequenceSpecs(data, { id: 'front', at: AT })) scene.add(spec as never);
    const world = { x: col(scene, 'b'), y: AT.y + geometry(scene).slots[0]!.y };
    const to = { x: col(scene, 'c'), y: world.y + 60 };
    scene.setLocked('front/msg:m1' as never, true);
    expect(run(createAddNoteAction(), { scene }, { world })).toBe('pass');
    expect(run(createAddMarkAction(), { scene }, { world })).toBe('pass');
    for (const make of [createDrawMessageAction, createDrawNoteAction, createWrapFragmentAction]) {
      expect(drag(make(), scene, world, to).handle).toEqual({});
    }
    expect(dataOf(scene)).toEqual(data);
    scene.setHidden('front' as never, true);
    run(createAddNoteAction(), { scene }, { world });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'note' });
  });

  it('can draw a message after two trailing lifeline marks', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
      initial: sequenceSpecs({
        ...data, steps: [data.steps[0]!, { kind: 'activate', participant: 'a' }, { kind: 'activate', participant: 'b' }],
      }, { id: 'seq', at: AT }) as never,
    });
    const root = placedSequences(scene as never)[0]!;
    const row = root.geometry.slots.at(-1)!.y;
    expect([row - 15, row, row + 15].map((y) => slotNear(root, y)?.place.index)).toEqual([1, 2, 3]);
    drag(createDrawMessageAction(), scene, root.toWorld(root.geometry.columns[0]!.x, row + 15), root.toWorld(root.geometry.columns[1]!.x, row + 15));
    expect(dataOf(scene).steps.map((step) => step.kind)).toEqual(['message', 'activate', 'activate', 'message']);
  });

  it('gives each slot of a sequence holding only marks an equal band from the heads to the foot', () => {
    const scene = sceneOf({ ...data, steps: [{ kind: 'activate', participant: 'a' }, { kind: 'activate', participant: 'b' }] });
    const root = placedSequences(scene as never)[0]!;
    const foot = root.geometry.heads[0]!.box.y + root.geometry.heads[0]!.box.height;
    const band = (root.pose.height - foot) / 3;
    const near = (y: number) => slotNear(root, y)!.place.index;
    expect([0.01, 0.99, 1.01, 1.99, 2.01, 2.99].map((n) => near(foot + band * n))).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it.each([
    ['a theme set in a larger face', (scene: Scene) => {
      const night = DIAGRAM_THEMES.night!;
      scene.doc.set(DIAGRAM_THEME_KEY, { ...night, id: 'big', font: { ...night.font, size: 24 } });
      return scene;
    }],
    ['a face the root holds as its own', () => createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
      initial: sequenceSpecs(data, { id: 'seq', at: AT, font: { fontFamily: 'serif', fontSize: 22 } }) as never,
    })],
  ])('previews a dragged note in the box it lands in, in %s', (_name, make) => {
    const scene = make(sceneOf());
    const y = AT.y + geometry(scene).slots[0]!.y;
    const before = new Set(geometry(scene).notes.map((n) => n.id));
    const { overlay } = drag(createDrawNoteAction(), scene, { x: col(scene, 'c'), y }, { x: col(scene, 'a'), y });
    const box = geometry(scene).notes.find((n) => !before.has(n.id))!.box;
    const corners = [{ x: AT.x + box.x, y: AT.y + box.y }, { x: AT.x + box.x + box.width, y: AT.y + box.y + box.height }];
    const points = (overlay as unknown as { points: Vec2[] }[])[0]!.points;
    for (const corner of corners) expect(points.some((p) => Math.abs(p.x - corner.x) < 1e-6 && Math.abs(p.y - corner.y) < 1e-6)).toBe(true);
  });

  it('spans a dragged note over the lifelines it crosses', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    drag(createDrawNoteAction(), scene, { x: col(scene, 'c'), y }, { x: col(scene, 'a'), y });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'note', over: ['a', 'b', 'c'] });
  });

  it('spans a dragged note over a lifeline created further down without naming it', () => {
    const steps = [data.steps[4]!, { kind: 'create' as const, participant: 'b' }, data.steps[0]!].map((s) => ('id' in s && s.id === 'm5' ? { ...s, from: 'a' } : s));
    const scene = sceneOf({ ...data, steps } as SequenceData);
    const y = AT.y + geometry(scene).slots[0]!.y;
    drag(createDrawNoteAction(), scene, { x: col(scene, 'a'), y }, { x: col(scene, 'c'), y });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'note', over: ['a', 'c'] });
  });
});

describe('a drag\'s preview', () => {
  const pointsOf = (overlay: unknown) => (overlay as { points: Vec2[] }[])[0]!.points.map((p) => ({ x: p.x - AT.x, y: p.y - AT.y }));

  it('ends a message on the lifeline it lands on, past the last one too', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    const { overlay } = drag(createDrawMessageAction(), scene, { x: col(scene, 'a'), y }, { x: col(scene, 'c') + 70, y: y + 10 });
    const m = geometry(scene).messages.find((q) => q.id === 'm6')!;
    expect(pointsOf(overlay)).toEqual([{ x: m.x1, y: m.y }, { x: m.x2, y: m.y }]);
  });

  it.each([
    ['message', createDrawMessageAction], ['note', createDrawNoteAction], ['fragment', createWrapFragmentAction],
  ])('adds no %s to another sequence that took the root\'s id', (_name, make) => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    const press = { x: col(scene, 'a'), y };
    const at = { x: col(scene, 'b'), y: y + 60 };
    const ctxAt = (p: Vec2) => ({ world: p, screen: p, modifiers: KEYS, deps: { scene } }) as unknown as InvocationCtx;
    const invoker = make().invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(press), undefined) as OngoingHandle;
    handle.onMove!(ctxAt(at));
    expect(handle.overlay!()).not.toBeNull();
    scene.remove('seq' as never);
    for (const spec of sequenceSpecs(data, { id: 'seq', at: AT })) scene.add(spec as never);
    handle.onMove!(ctxAt(at));
    expect(handle.overlay!()).toBeNull();
    handle.onEnd!(ctxAt(at), 'commit');
    handle.replay!({});
    expect(dataOf(scene)).toBe(data);
  });

  it('outlines the fragment it adds, over only the lifelines its rows touch', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
      initial: sequenceSpecs({ ...data, steps: [data.steps[0]!] }, { id: 'seq', at: AT }) as never,
    });
    const { slots } = geometry(scene);
    const x = col(scene, 'a');
    const { overlay } = drag(createWrapFragmentAction(), scene, { x, y: AT.y + slots[0]!.y }, { x, y: AT.y + slots[1]!.y });
    const f = scene.get('seq/frag:f1' as never)!.pose as RectPose;
    const points = pointsOf(overlay);
    expect(points[0]!.x + AT.x).toBeCloseTo((worldPoses(scene as never, 'document')('seq/frag:f1' as never) as RectPose).x);
    expect(points[2]!.x - points[0]!.x).toBeCloseTo(f.width);
    expect(points[2]!.y - points[0]!.y).toBeCloseTo(f.height);
    expect(points[2]!.x).toBeLessThan(geometry(scene).columns[2]!.x);
  });
});

describe('the Mark action', () => {
  it('puts the chosen mark on the nearest lifeline at the nearest row, a creation once', () => {
    const scene = sceneOf();
    const y = AT.y + geometry(scene).slots[0]!.y;
    run(createAddMarkAction(), { scene }, { world: { x: col(scene, 'c') + 3, y }, mark: 'destroy' });
    expect(dataOf(scene).steps[0]).toEqual({ kind: 'destroy', participant: 'c' });
    run(createAddMarkAction(), { scene }, { world: { x: col(scene, 'b'), y } });
    expect(dataOf(scene).steps[0]).toEqual({ kind: 'activate', participant: 'b' });
    const before = scene.historyIndex();
    run(createAddMarkAction(), { scene }, { world: { x: col(scene, 'a'), y }, mark: 'create' });
    run(createAddMarkAction(), { scene }, { world: { x: col(scene, 'a'), y }, mark: 'create' });
    expect(scene.historyIndex()).toBe(before + 1);
  });
});

describe('picking and deleting parts', () => {
  const selectionOf = (held: string[]) => ({ get: () => held, set: (next: string[]) => { held.splice(0, held.length, ...next); } });

  it('picks the node drawing a part, Shift adding to the pick', () => {
    const scene = sceneOf();
    const held: string[] = [];
    const selection = selectionOf(held);
    const hit = (part: string, id: string) => ({ payload: { targetId: 'seq', root: 'seq', part, id } });
    run(selectSequencePartAction, { scene, selection }, { affordance: hit('head', 'a') });
    run(selectSequencePartAction, { scene, selection }, { affordance: hit('step', 'f1'), mods: { shift: true } });
    expect(held).toEqual(['seq/head:a', 'seq/frag:f1']);
  });

  it('deletes a head\'s participant and a fragment as one edit, and the rest as core does', () => {
    const scene = sceneOf();
    scene.add({ id: 'loose', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} } as never);
    const held = ['seq/head:c', 'seq/frag:f1', 'loose'];
    run(createSequenceDeleteAction(), { scene, operands: { ...selectionOf(held), adapterMethods: {} } }, {});
    const next = dataOf(scene);
    expect(next.participants.map((p) => p.id)).toEqual(['a', 'b']);
    expect(findStep(next.steps, 'f1')).toBeNull();
    expect(findStep(next.steps, 'm5')).toBeNull();
    expect(scene.get('loose' as never)).toBeUndefined();
    expect(held).toEqual([]);
  });

  it('hands a host commit no edit to a sequence a sibling part locks', () => {
    const scene = sceneOf();
    scene.setLocked('seq/msg:m5' as never, true);
    const commit = vi.fn();
    const held = ['seq/head:a'];
    const deps = { scene, operands: { ...selectionOf(held), adapterMethods: {} } };
    const action = createSequenceDeleteAction({ commit });
    expect(action.enabled?.(deps as never)).toBe(ActionDisabledReason.Locked);
    run(action, deps, {});
    expect(commit).not.toHaveBeenCalled();
    expect(held).toEqual(['seq/head:a']);
  });

  it('empties the operands Delete read when a host commits the edit and others only removes', () => {
    const scene = sceneOf();
    scene.add({ id: 'loose', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} } as never);
    for (const picked of [['seq/msg:m1', 'loose'], ['seq/msg:m1']]) {
      const held = [...picked];
      const others = vi.fn();
      const commit = vi.fn();
      run(createSequenceDeleteAction({ commit, others }), { scene, operands: { ...selectionOf(held), adapterMethods: {} } }, {});
      expect(commit).toHaveBeenCalledTimes(1);
      expect(held).toEqual([]);
    }
  });

  it('is one undo entry over several sequences and other nodes, which puts the selection back', () => {
    const scene = sceneOf();
    for (const spec of sequenceSpecs(data, { id: 'other', at: { x: 2000, y: 0 } })) scene.add(spec as never);
    scene.add({ id: 'loose', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} } as never);
    const operands = { get: () => scene.getSelection(), set: (ids: readonly never[]) => scene.setSelection(ids), adapterMethods: {} };
    for (const held of [['seq/msg:m1', 'loose'], ['seq/msg:m1', 'other/msg:m2']]) {
      scene.setSelection(held as never);
      const was = scene.historyIndex();
      run(createSequenceDeleteAction(), { scene, operands }, {});
      expect(findStep(dataOf(scene).steps, 'm1')).toBeNull();
      expect(scene.getSelection()).toEqual([]);
      expect(scene.historyIndex()).toBe(was + 1);
      scene.undo();
      expect(findStep(dataOf(scene).steps, 'm1')).not.toBeNull();
      expect(findStep(dataOf(scene, 'other').steps, 'm2')).not.toBeNull();
      expect(scene.get('loose' as never)).toBeDefined();
      expect(scene.getSelection()).toEqual(held);
    }
  });
});
