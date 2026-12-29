import { createScene, worldPoses, type ChromeState, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { SEQ_FIXTURE as data } from './fixture';
import { createSequenceLayer, shownSequences, sequenceScratchOf, type SequenceScratch } from './layer';
import { sequencePartNodeOf } from './select';
import { sequenceSpecs } from './specs';
import type { SequenceData } from './types';

type Root = { id: string; data: SequenceData; at?: { x: number; y: number }; layer?: 'main' | 'over' };
const sceneOf = (...roots: Root[]) => createScene<unknown, 'main' | 'over', RectPose>({
  systemLayers: [{ id: 'main' }, { id: 'over' }], registry: withDiagramRegistry(),
  initial: roots.flatMap(({ data: seq, ...opts }) => sequenceSpecs<'main' | 'over'>(seq, opts)) as never,
});
type Scene = ReturnType<typeof sceneOf>;

/** What a press at `x`, `y` of root `root`'s own frame lands on, in a view `state` overrides. */
function pressed(scene: Scene, x: number, y: number, state: Partial<ChromeState> = {}, root = 'seq'): SequenceScratch | null {
  const at = shownSequences(scene as never).find((p) => p.id === root)!.toWorld(x, y);
  const full: ChromeState = {
    selection: [], multiActive: false, unionBounds: null, modifiers: { alt: false, shift: false, meta: false, ctrl: false },
    boundsOf: (id) => worldPoses(scene as never)(id as never) as RectPose, ...state,
  };
  const hit = createSequenceLayer(scene as never).hitTest!(at.x, at.y, full, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 800, height: 800 });
  return hit === null ? null : sequenceScratchOf({ payload: (hit as { initialScratch?: unknown }).initialScratch });
}

const geometry = (scene: Scene, root = 'seq') => shownSequences(scene as never).find((p) => p.id === root)!.geometry;
const middle = (r: { x: number; y: number; width: number; height: number }) => [r.x + r.width / 2, r.y + r.height / 2] as const;

describe('which parts take a press', () => {
  const boxed: SequenceData = { ...data, autonumber: 1, boxes: [{ id: 'x', label: 'Front', members: ['c'] }] };

  it('gives none to a part hidden, on a layer the view leaves out, or not drawn at its zoom', () => {
    const scene = sceneOf({ id: 'seq', data: boxed });
    const g = geometry(scene);
    const m5 = g.messages.find((m) => m.id === 'm5')!;
    const presses = [
      ['head', 'seq/head:a', ...middle(g.heads[0]!.box)], ['step', 'seq/note:n1', ...middle(g.notes[0]!.box)], ['step', 'seq/frag:f1/tab', ...middle(g.fragments![0]!.grip)],
      ['box', 'seq/box:x', ...middle(g.boxes![0]!.grip)], ['mark', 'seq/act:0', ...middle(g.marks![0]!.grip)], ['end', 'seq/msg:m5', m5.x2, m5.y],
    ] as const;
    for (const [part, node, x, y] of presses) {
      const keys = [node, node.replace(/\/tab$/, '/type')];
      if (part === 'end') keys.push(`${node}/cross`, `${node}/cross:from`);
      else keys.push(`${node}/text`);
      const was = pressed(scene, x, y);
      expect(was, node).toMatchObject({ part });
      expect(pressed(scene, x, y, { drawnNow: () => (id) => (keys.includes(id) ? null : 'full') }), node).not.toEqual(was);
      keys.filter((key) => scene.get(key as never)).forEach((key) => scene.setLayer(key as never, 'over'));
      expect(pressed(scene, x, y, { layerIsPainted: (layer) => layer !== 'over' }), node).not.toEqual(was);
      keys.filter((key) => scene.get(key as never)).forEach((key) => scene.setHidden(key as never, true));
      expect(pressed(scene, x, y), node).not.toEqual(was);
      keys.filter((key) => scene.get(key as never)).forEach((key) => scene.setHidden(key as never, false));
    }
  });

  it('gives a message only the reach of what it still shows', () => {
    const scene = sceneOf({ id: 'seq', data });
    const m1 = geometry(scene).messages.find((m) => m.id === 'm1')!;
    scene.setHidden('seq/msg:m1' as never, true);
    expect(pressed(scene, m1.x1, m1.y)).toBeNull();
    expect(pressed(scene, ...middle(m1.text!))).toMatchObject({ part: 'step', id: 'm1' });
  });

  it('gives none to a sequence on a layer the view leaves out', () => {
    const scene = sceneOf({ id: 'seq', data, layer: 'over' });
    const head = middle(geometry(scene).heads[0]!.box);
    expect(pressed(scene, ...head)).toMatchObject({ part: 'head', id: 'a' });
    expect(pressed(scene, ...head, { layerIsPainted: (layer) => layer !== 'over' })).toBeNull();
  });
});

const call = (id: string, from: string, to: string) => ({ kind: 'message', id, from, to, line: 'solid', head: 'arrow' }) as const;

describe('a message end standing on a destruction\'s cross', () => {
  const kill = { kind: 'destroy', participant: 'b' } as const;
  const participants = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const activations = (count: number) => Array.from({ length: count }, () => ({ kind: 'activate', participant: 'b' }) as const);

  it.each([
    ['from the left', [kill, call('m', 'a', 'b')], 'to', -1],
    ['from the right', [kill, call('m', 'c', 'b')], 'to', 1],
    ['from itself', [kill, call('m', 'b', 'b')], 'to', 1],
    ['from the left onto one bar', [...activations(1), kill, call('m', 'a', 'b')], 'to', -1],
    ['from the left onto nested bars', [...activations(3), kill, call('m', 'a', 'b')], 'to', -1],
    ['from the right onto nested bars', [...activations(3), kill, call('m', 'c', 'b')], 'to', 1],
    ['sent as the last thing it does', [call('m', 'b', 'c'), kill], 'from', 1],
  ] as const)('shares the press with it at the lifeline: %s', (_name, steps, end, side) => {
    const scene = sceneOf({ id: 'seq', data: { participants, steps } });
    for (const rotation of [0, 0.6]) {
      scene.setPose('seq' as never, { ...scene.get('seq' as never)!.pose, rotation });
      const g = geometry(scene);
      const m = g.messages[0]!;
      const [x, y] = middle(g.marks!.find((q) => q.id === 'destroy:b')!.grip);
      const at = end === 'to' ? m.x2 : m.x1;
      expect(pressed(scene, side > 0 ? Math.max(x, at) + 1 : Math.min(x, at) - 1, y)).toMatchObject({ part: 'end', id: 'm', end });
      expect(pressed(scene, x - side * 5, y)).toMatchObject({ part: 'mark', id: 'destroy:b' });
    }
  });
});

describe('a press where two sequences overlap', () => {
  const lower: Root = { id: 'low', data: { participants: [{ id: 'a' }, { id: 'b' }], steps: [call('m', 'a', 'b')] } };
  const upperData: SequenceData = { participants: [{ id: 'p' }], steps: [{ kind: 'note', id: 'n', over: ['p'], text: 'a note' }] };

  /** `low` with `high`'s note over its message's end, and that end's point in `low`'s frame. */
  const overlapped = (layers: { low: 'main' | 'over'; high: 'main' | 'over' }) => {
    const alone = sceneOf({ ...lower }, { id: 'high', data: upperData });
    const m = geometry(alone, 'low').messages[0]!;
    const [nx, ny] = middle(geometry(alone, 'high').notes[0]!.box);
    const scene = sceneOf({ ...lower, layer: layers.low }, { id: 'high', data: upperData, at: { x: m.x2 - nx, y: m.y - ny }, layer: layers.high });
    return { scene, x: m.x2, y: m.y };
  };

  it('goes to the one painted on top, by the order the view paints layers in', () => {
    const { scene, x, y } = overlapped({ low: 'main', high: 'main' });
    expect(pressed(scene, x, y, {}, 'low')).toMatchObject({ root: 'high', part: 'step', id: 'n' });
    const layered = overlapped({ low: 'main', high: 'over' });
    const flipped = { layerRank: (layer: string) => (layer === 'over' ? 0 : 1) };
    expect(pressed(layered.scene, x, y, {}, 'low')).toMatchObject({ root: 'high' });
    expect(pressed(layered.scene, x, y, flipped, 'low')).toMatchObject({ root: 'low', part: 'end', id: 'm', end: 'to' });
  });
});

it('finds a saved destruction grip whose participant ID was unescaped', () => {
  const id = 'api/v1';
  const seq: SequenceData = { participants: [{ id }], steps: [{ kind: 'destroy', participant: id }] };
  const scene = sceneOf({ id: 'seq', data: seq });
  const root = scene.get('seq' as never)!;
  const original = root.data as { diagram: { geometry: ReturnType<typeof geometry> } };
  const mark = original.diagram.geometry.marks![0]!;
  scene.update(root.id, { data: { diagram: { ...original.diagram, geometry: {
    ...original.diagram.geometry, marks: [{ ...mark, id: `destroy:${id}` }],
  } } } });
  expect(pressed(scene, ...middle(mark.grip))).toMatchObject({ part: 'mark', id: 'destroy:api%2Fv1' });
});

it('offers the visible cross and number text when the rest of a message is hidden', () => {
  const seq: SequenceData = {
    participants: [{ id: 'a' }, { id: 'b' }], autonumber: 1, steps: [{ ...call('m', 'a', 'b'), head: 'cross' }],
  };
  const scene = sceneOf({ id: 'seq', data: seq });
  const m = geometry(scene).messages[0]!;
  scene.setHidden('seq/msg:m' as never, true);
  scene.setHidden('seq/msg:m/number' as never, true);
  const cross = pressed(scene, m.x2, m.y);
  expect(cross).toMatchObject({ part: 'end', id: 'm', end: 'to' });
  expect(sequencePartNodeOf(scene, cross!)).toBe('seq/msg:m/cross');
  expect(pressed(scene, m.x1, m.y)?.part).toBe('step');
  const number = pressed(scene, ...middle(m.number!.box));
  expect(number).toMatchObject({ part: 'step', id: 'm' });
  expect(sequencePartNodeOf(scene, number!)).toBe('seq/msg:m/number/text');
});

it('uses the top painted part through layer filters and locked roots', () => {
  const seq: SequenceData = { participants: [{ id: 'a' }], steps: [{ kind: 'note', id: 'n', text: 'Note', over: ['a'] }] };
  const scene = sceneOf({ id: 'seq', data: seq }, { id: 'front', data: seq });
  const point = middle(geometry(scene).notes[0]!.box);
  const low = 'seq/note:n' as never;
  const high = 'front/note:n' as never;
  for (const id of ['seq/note:n/text', 'front/note:n/text']) scene.setHidden(id as never, true);
  const overOnly = { layerIsPainted: (layer: string) => layer === 'over' };
  for (const raised of [false, true]) {
    for (const hidden of [false, true]) {
      for (const locked of [false, true]) {
        scene.setLocked('front' as never, false);
        scene.setLayer(low, raised ? 'over' : 'main');
        scene.setHidden(high, hidden);
        scene.setLocked('front' as never, locked);
        const want = raised || hidden ? 'seq' : locked ? undefined : 'front';
        expect(pressed(scene, ...point)?.root).toBe(want);
        expect(pressed(scene, ...point, overOnly)?.root).toBe(raised ? 'seq' : undefined);
      }
    }
  }
});
