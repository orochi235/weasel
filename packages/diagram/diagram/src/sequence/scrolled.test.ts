import { asNodeId, createScene, worldPoses, type ChromeState, type RectPose } from '@weasel-js/core';
import type { Action, ActionDeps, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { Point as Vec2 } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { createSequenceDragAction } from './actions';
import { createAddNoteAction } from './authorActions';
import { createDrawMessageAction, createWrapFragmentAction } from './authorDrags';
import { SEQ_FIXTURE as data } from './fixture';
import { SEQUENCE_AFFORDANCE_KIND, createSequenceLayer, placedSequences, sequenceScratchOf, type SequenceScratch } from './layer';
import { sequenceSpecs } from './specs';
import { sequenceRootOf } from './trait';

const KEYS = { alt: false, shift: false, meta: false, ctrl: false };
const AT = { x: 20, y: 10 };
const FRAME = asNodeId('frame');
const SEQ = asNodeId('seq');

function sceneOf() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
    initial: [
      { kind: 'group', id: 'frame', layer: 'main', parent: null, pose: { x: 100, y: 100, width: 600, height: 600 }, data: {} },
      ...sequenceSpecs(data, { id: 'seq', at: AT }),
    ] as never,
  });
  scene.move(SEQ, FRAME);
  return scene;
}
type Scene = ReturnType<typeof sceneOf>;

const dataOf = (scene: Scene) => sequenceRootOf(scene.get(SEQ)!)!.sequence;
const geometry = (scene: Scene) => placedSequences(scene as never)[0]!.geometry;
/** The world point the view shows `x`, `y` of the sequence's frame at. */
const shown = (scene: Scene, x: number, y: number): Vec2 => {
  const pose = worldPoses(scene)(SEQ);
  return { x: pose.x + x, y: pose.y + y };
};

function pressAt(scene: Scene, layer: ReturnType<typeof createSequenceLayer>, at: Vec2): SequenceScratch | null {
  const state: ChromeState = {
    selection: [], multiActive: false, unionBounds: null, modifiers: KEYS, boundsOf: (id) => worldPoses(scene)(asNodeId(id)),
  };
  const hit = layer.hitTest!(at.x, at.y, state, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 800, height: 800 });
  return hit === null ? null : sequenceScratchOf({ payload: (hit as { initialScratch?: unknown }).initialScratch });
}

function begin(action: Action, scene: Scene, start: Vec2, scratch?: Partial<SequenceScratch>) {
  const ctxAt = (p: Vec2) => ({
    world: p, screen: p, modifiers: KEYS, deps: { scene },
    drag: {
      start, current: p, delta: { x: p.x - start.x, y: p.y - start.y },
      affordance: { kind: SEQUENCE_AFFORDANCE_KIND, payload: { targetId: 'seq', root: 'seq', ...scratch } },
    },
  }) as unknown as InvocationCtx;
  const invoker = action.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  return { handle: invoker.start(ctxAt(start), undefined) as OngoingHandle, ctxAt };
}

describe('a sequence in a scrolled container', () => {
  it('takes a press where the view shows its parts, however the container scrolls or moves between presses', () => {
    const scene = sceneOf();
    const layer = createSequenceLayer(scene as never);
    const { box } = geometry(scene).heads[1]!;
    const head = () => shown(scene, box.x + box.width / 2, box.y + box.height / 2);
    const expectHeld = () => {
      for (let i = 0; i < 3; i++) expect(pressAt(scene, layer, head())).toMatchObject({ part: 'head', id: 'b' });
    };
    expectHeld();
    const before = head();
    scene.scroll.set(FRAME, { x: 0, y: 60 });
    expect(head()).toEqual({ x: before.x, y: before.y - 60 });
    expectHeld();
    expect(pressAt(scene, layer, before)).not.toMatchObject({ part: 'head' });
    scene.overrides.set(FRAME, { pose: { ...scene.get(FRAME)!.pose, x: 400 } });
    expect(head().x).toBe(before.x + 300);
    expectHeld();
  });

  it('drops a dragged step on the row shown under the pointer', () => {
    const scene = sceneOf();
    scene.scroll.set(FRAME, { x: 0, y: 60 });
    const g = geometry(scene);
    const m5 = g.messages.find((m) => m.id === 'm5')!;
    const { handle, ctxAt } = begin(createSequenceDragAction(), scene, shown(scene, m5.x1 + 20, m5.y), { part: 'step', id: 'm5' });
    const to = ctxAt(shown(scene, m5.x1 + 20, g.slots[0]!.y));
    handle.onMove!(to);
    handle.onEnd!(to, 'commit');
    expect(dataOf(scene).steps[0]).toMatchObject({ id: 'm5' });
    expect(scene.get(SEQ)!.pose).toMatchObject(AT);
  });

  it('keeps a dragged head under the pointer when the container scrolls beneath it', () => {
    const scene = sceneOf();
    const [a, b] = geometry(scene).columns;
    const start = shown(scene, a!.x, geometry(scene).heads[0]!.box.y + 5);
    const { handle, ctxAt } = begin(createSequenceDragAction(), scene, start, { part: 'head', id: 'a' });
    const reach = b!.x - a!.x + 10;
    scene.scroll.set(FRAME, { x: reach, y: 0 });
    handle.onMove!(ctxAt(start));
    expect((handle.previewPose!('seq/head:a') as RectPose).x).toBeCloseTo((scene.get(asNodeId('seq/head:a'))!.pose).x + reach);
    handle.onEnd!(ctxAt(start), 'commit');
    expect(dataOf(scene).participants.map((p) => p.id)).toEqual(['b', 'a', 'c']);
  });

  it('authors at the lifeline and row shown under the pointer', () => {
    const scene = sceneOf();
    scene.scroll.set(FRAME, { x: 40, y: 60 });
    const [, b, c] = geometry(scene).columns;
    const row = geometry(scene).slots[0]!.y;
    const { handle, ctxAt } = begin(createDrawMessageAction(), scene, shown(scene, b!.x, row));
    const to = ctxAt(shown(scene, c!.x, row));
    handle.onMove!(to);
    const overlay = handle.overlay!();
    handle.onEnd!(to, 'commit');
    const drawn = geometry(scene).messages[0]!;
    expect(overlay).toMatchObject([{ points: [shown(scene, drawn.x1, drawn.y), shown(scene, drawn.x2, drawn.y)] }]);
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'message', from: 'b', to: 'c' });

    const note = createAddNoteAction().invoker!;
    if (note.timing !== 'immediate') throw new Error('expected an immediate invoker');
    note.run({ scene } as unknown as ActionDeps, { world: shown(scene, geometry(scene).columns[0]!.x, geometry(scene).slots[0]!.y) });
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'note', over: ['a'] });
  });

  it('wraps from the row pressed when the container scrolls mid-drag', () => {
    const scene = sceneOf();
    const top = geometry(scene).slots.filter((s) => s.place.parent === null);
    const { handle, ctxAt } = begin(createWrapFragmentAction(), scene, shown(scene, 60, top[0]!.y));
    scene.scroll.set(FRAME, { x: 0, y: 60 });
    handle.onEnd!(ctxAt(shown(scene, 60, top[1]!.y)), 'commit');
    expect(dataOf(scene).steps[0]).toMatchObject({ kind: 'fragment', sections: [{ steps: [data.steps[0]] }] });
  });
});
