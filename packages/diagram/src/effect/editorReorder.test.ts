import type { Action, InvocationCtx } from '@weasel-js/routing';
import { describe, expect, it, vi } from 'vitest';
import { createEditorReorderContributions, laneMove, type ReorderSource } from './editorReorder';
import { mainChain } from './mainChain';
import type { EffectDoc, EffectStage } from './types';

const img = (id: string): EffectStage => ({ id, title: id, inputs: [{ id: 'image', type: 'image' }], outputs: [{ id: 'out', type: 'image' }] });
const DOC: EffectDoc = {
  pipeline: {
    stages: [{ id: 'src', title: 'src', kind: 'source', outputs: [{ id: 'out', type: 'image' }] }, img('a'), img('b')],
    wires: [
      { id: 'w1', from: { stage: 'src', port: 'out' }, to: { stage: 'a', port: 'image' } },
      { id: 'w2', from: { stage: 'a', port: 'out' }, to: { stage: 'b', port: 'image' } },
    ],
  },
  places: {},
};
const BOXES: Record<string, { x: number; y: number; width: number; height: number }> = {
  src: { x: 0, y: 0, width: 100, height: 50 },
  a: { x: 200, y: 0, width: 100, height: 50 },
  b: { x: 400, y: 0, width: 100, height: 50 },
};

function drag(action: Action, from: { x: number; y: number }, to: { x: number; y: number }, between?: () => void): void {
  const ctx = (p: { x: number; y: number }) => ({
    world: p, modifiers: { alt: false, shift: false, meta: false, ctrl: false }, deps: {},
    drag: { start: from, current: p, delta: { x: p.x - from.x, y: p.y - from.y } },
  }) as unknown as InvocationCtx;
  if (action.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = action.invoker.start(ctx(from));
  handle.onMove?.(ctx(to));
  between?.();
  handle.onEnd?.(ctx(to), 'commit');
}

describe('createEditorReorderContributions', () => {
  it('reads a stage drop among the drawn items when the order names one with no box', () => {
    const onChange = vi.fn();
    const source: ReorderSource = {
      doc: DOC,
      order: { axis: 'x', items: [{ id: 'src' }, { id: 'ghost' }, { id: 'a' }, { id: 'b' }] },
      laneOrder: undefined,
      boxOf: (id) => BOXES[id],
      onChange,
    };
    const [stages] = createEditorReorderContributions(() => source);
    drag(stages!.actions![0]!, { x: 450, y: 25 }, { x: 160, y: 25 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(mainChain(onChange.mock.calls[0]![0].pipeline)).toEqual(['src', 'b', 'a']);
  });
});

describe('laneMove', () => {
  const lanes = { axis: 'y' as const, items: [{ id: '~lane:image' }, { id: '~lane:number' }] };

  it('keeps the lane order entries whose type has no lane drawn where they were', () => {
    const doc: EffectDoc = { ...DOC, laneOrder: ['mask', 'image', 'number'] };
    expect(laneMove(doc, lanes, { id: '~lane:number', from: 1, to: 0, order: [] }).laneOrder).toEqual(['mask', 'number', 'image']);
  });

  it('starts from the order it is given, putting drawn lanes it lacks after it', () => {
    expect(laneMove(DOC, lanes, { id: '~lane:number', from: 1, to: 0, order: [] }, ['mask', 'number']).laneOrder)
      .toEqual(['mask', 'number', 'image']);
  });
});

it.each([
  ['swap', ['~lane:mask', '~lane:image', '~lane:number']],
  ['insert', ['~lane:extra', '~lane:image', '~lane:mask', '~lane:number']],
  ['remove', ['~lane:image', '~lane:number']],
] as const)('cancels a lane drop when an external edit causes a %s', (_, updated) => {
  const onChange = vi.fn();
  let source: ReorderSource = {
    doc: DOC,
    order: undefined,
    laneOrder: { axis: 'y', items: ['~lane:image', '~lane:mask', '~lane:number'].map((id) => ({ id })) },
    boxOf: (id) => {
      const i = source.laneOrder?.items.findIndex((item) => item.id === id) ?? -1;
      return i < 0 ? undefined : { x: 0, y: i * 100, width: 600, height: 60 };
    },
    onChange,
  };
  const [, lanes] = createEditorReorderContributions(() => source);
  const move = lanes!.actions![0]!;
  drag(move, { x: 30, y: 30 }, { x: 30, y: 300 }, () => {
    source = { ...source, laneOrder: { axis: 'y', items: updated.map((id) => ({ id })) } };
  });
  expect(onChange).not.toHaveBeenCalled();
  drag(move, { x: 30, y: 30 }, { x: 30, y: 500 }, () => {
    source = { ...source, doc: { ...source.doc, places: { a: { x: 4, y: 1 } } } };
  });
  expect(onChange).toHaveBeenCalledOnce();
});
