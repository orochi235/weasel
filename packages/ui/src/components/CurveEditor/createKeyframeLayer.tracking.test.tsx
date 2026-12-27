import { describe, expect, it, vi } from 'vitest';
import { useState, type ReactElement } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { keyframeLayerState, type KeyframeLayerState } from './createKeyframeLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import { KeyframeLayer } from './KeyframeLayer';

// A 200×100 plot over t 0..1000, value 0..10: x = t / 5, y = 100 - value * 10.
const KEYS = [
  { t: 0, value: 0 },
  { t: 500, value: 10, easing: { bezier: [0.4, 0, 0.2, 1] as const } },
  { t: 1000, value: 5 },
];
const EARLIER = { t: 100, value: 2 };

const svg = (): SVGSVGElement => document.querySelector('svg')!;
const down = (x: number, y: number) => fireEvent.pointerDown(svg(), { clientX: x, clientY: y, button: 0, pointerId: 1 });
const move = (x: number, y: number) => fireEvent.pointerMove(document, { clientX: x, clientY: y, pointerId: 1 });
const up = (x: number, y: number) => fireEvent.pointerUp(document, { clientX: x, clientY: y, pointerId: 1 });

/** An owner that keeps the layer's state, previews through `onInput` when `previews`, and can edit it mid-drag. */
function owner(previews: boolean, initial: Partial<KeyframeLayerState> = {}) {
  const onChange = vi.fn();
  let edit: (f: (s: KeyframeLayerState) => KeyframeLayerState) => void = () => {};
  function Owner(): ReactElement {
    const [state, setState] = useState<KeyframeLayerState>(() => ({ ...keyframeLayerState(KEYS), ...initial }));
    edit = setState;
    return (
      <LayeredCurveEditor width={200} height={100} xRange={[0, 1000]} yRange={[0, 10]} history={false}>
        <KeyframeLayer
          label="x"
          state={state}
          onInput={previews ? setState : undefined}
          onChange={(next, prev) => { setState(next); onChange(next, prev); }}
        />
      </LayeredCurveEditor>
    );
  }
  render(<Owner />);
  return { onChange, edit: (f: (s: KeyframeLayerState) => KeyframeLayerState) => act(() => edit(f)) };
}

/** `s` with a key inserted ahead of the key at t 500, the drag and selection left as they were. */
const insertEarlier = (s: KeyframeLayerState): KeyframeLayerState => ({ ...s, keys: [s.keys[0], EARLIER, ...s.keys.slice(1)] });

describe('a drag after its owner inserts a key ahead of its target', () => {
  it('previews the dragged key, not the one now at its old index, before the next move', () => {
    const { onChange, edit } = owner(true);
    down(100, 0);
    move(110, 0);
    edit(insertEarlier);
    const dragging = document.querySelector('[data-dragging="true"]')!;
    expect(dragging.getAttribute('data-keyframe-index')).toBe('2');
    expect(document.querySelector('[aria-current="true"][data-keyframe-index]')!.getAttribute('data-keyframe-index')).toBe('2');
    up(110, 0);
    const [next] = onChange.mock.lastCall! as [KeyframeLayerState];
    expect(next.keys.map((k) => k.t)).toEqual([0, 100, 550, 1000]);
  });

  it('carries a key drag the owner never saw on to the key it pressed', () => {
    const { onChange, edit } = owner(false);
    down(100, 0);
    move(110, 0);
    edit(insertEarlier);
    move(120, 0);
    up(120, 0);
    const [next] = onChange.mock.lastCall! as [KeyframeLayerState];
    expect(next.keys.map((k) => k.t)).toEqual([0, 100, 600, 1000]);
  });

  it('draws the handles and band on the dragged segment, and commits it there, before the next move', () => {
    const { onChange, edit } = owner(true, { selectedSegment: 1 });
    // Handle 1 sits at t 200, value 0: plot (40, 100).
    down(40, 100);
    move(50, 50);
    edit(insertEarlier);
    expect(document.querySelector('[aria-current="true"][data-segment-index]')!.getAttribute('data-segment-index')).toBe('2');
    up(50, 50);
    const [next] = onChange.mock.lastCall! as [KeyframeLayerState];
    expect(next.keys[2].easing).toEqual({ bezier: [0.5, 0.5, 0.2, 1] });
    expect(next.keys[1]).toEqual(EARLIER);
    expect(next.selectedSegment).toBe(2);
  });

  it('keeps a handle following the pointer after an owner refresh drops the drag it never saw', () => {
    const { onChange, edit } = owner(false, { selectedSegment: 1 });
    down(40, 100);
    move(50, 50);
    // A key added after the segment: it and its two keys are as they were, and the owner holds no drag.
    edit((s) => ({ ...s, keys: [...s.keys.slice(0, 2), { t: 800, value: 1 }, s.keys[2]] }));
    move(60, 40);
    up(60, 40);
    const [next] = onChange.mock.lastCall! as [KeyframeLayerState];
    const bezier = (next.keys[1].easing as { bezier: readonly number[] }).bezier;
    [0.6, 0.6, 0.2, 1].forEach((v, i) => expect(bezier[i]).toBeCloseTo(v));
  });
});

describe('a drag whose owner removes its target', () => {
  const selected = (kind: 'keyframe' | 'segment'): Element | null => document.querySelector(`[aria-current="true"][data-${kind}-index]`);
  /** `s` without the key at t 500, the drag and selection left as they were. */
  const removeTarget = (s: KeyframeLayerState): KeyframeLayerState => ({ ...s, keys: s.keys.filter((k) => k.t !== 500) });

  it.each([['key', 'keyframe', 0, 0], ['handle', 'segment', 100, 1]] as const)(
    'selects no neighbor after a %s drag: at once, on the next move, or on release', (kind, mark, y, segment) => {
      const { onChange, edit } = owner(true, { selectedSegment: segment || null });
      const x = kind === 'key' ? 100 : 40;
      down(x, y);
      move(x + 10, 50);
      edit(removeTarget);
      expect(selected(mark)).toBeNull();
      move(x + 20, 40);
      expect(selected(mark)).toBeNull();
      up(x + 20, 40);
      expect(selected(mark)).toBeNull();
      const committed = onChange.mock.lastCall?.[0] as KeyframeLayerState | undefined;
      if (committed) expect(committed.keys.map((k) => k.t)).toEqual([0, 1000]);
    },
  );

  it('selects no neighbor when released with no move after the removal', () => {
    const { edit } = owner(true);
    down(100, 0);
    move(110, 50);
    edit(removeTarget);
    up(110, 50);
    expect(selected('keyframe')).toBeNull();
  });

  it('keeps a selection the owner set itself', () => {
    const { edit } = owner(true);
    down(100, 0);
    move(110, 50);
    edit((s) => ({ ...removeTarget(s), selectedKey: 0 }));
    up(110, 50);
    expect(selected('keyframe')!.getAttribute('data-keyframe-index')).toBe('0');
  });
});
