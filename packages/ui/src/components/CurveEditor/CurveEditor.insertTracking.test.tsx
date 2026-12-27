import { describe, expect, it, vi } from 'vitest';
import { useState, type ReactElement } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { CurveEditor, type ControlPoint } from './CurveEditor';

// jsdom lays nothing out, so a client point is a plot point: model (x, y) is plot (200x, 100 - 100y).
const ENDS: ControlPoint[] = [{ x: 0, y: 0 }, { x: 1, y: 1 }];

const svg = (): SVGSVGElement => document.querySelector('svg')!;
const anchors = (): Element[] => [...document.querySelectorAll('[data-anchor-index]')];

/** An owner that writes every preview back and can change its value mid-drag. */
function owner() {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const onCancel = vi.fn();
  let set: (v: ControlPoint[]) => void = () => {};
  let current: ControlPoint[] = ENDS;
  function Owner(): ReactElement {
    const [value, setValue] = useState<ControlPoint[]>(ENDS);
    set = setValue;
    current = value;
    return (
      <CurveEditor
        value={value}
        onInput={(next) => { onInput(next); setValue(next); }}
        onChange={onChange}
        onCancel={onCancel}
        addPointMode="click-curve"
        width={200}
        height={100}
      />
    );
  }
  render(<Owner />);
  return { onInput, onChange, onCancel, set: (v: ControlPoint[]) => act(() => set(v)), value: () => current };
}

describe('a point inserted by a curve press', () => {
  it('ends its drag once the owner removes it, and is never put back', () => {
    const { onInput, onChange, onCancel, set } = owner();
    fireEvent.pointerDown(svg(), { clientX: 100, clientY: 50, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 40, pointerId: 1 });
    expect(anchors()).toHaveLength(3);
    set(ENDS);
    expect(anchors()).toHaveLength(2);
    onInput.mockClear();
    fireEvent.pointerMove(document, { clientX: 100, clientY: 30, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 100, clientY: 30, pointerId: 1 });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(anchors()).toHaveLength(2);
  });

  it('leaves a point the owner put in its place when the insertion is canceled', () => {
    const { set, value } = owner();
    fireEvent.pointerDown(svg(), { clientX: 100, clientY: 50, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 40, pointerId: 1 });
    const fresh: ControlPoint = { ...value()[1]! };
    set([value()[0]!, fresh, value()[2]!]);
    fireEvent.keyDown(svg(), { key: 'Escape' });
    fireEvent.pointerUp(document, { clientX: 100, clientY: 40, pointerId: 1 });
    expect(value()).toHaveLength(3);
    expect(value()[1]).toBe(fresh);
  });

  it('still takes back a point it inserted on Escape', () => {
    const { value } = owner();
    fireEvent.pointerDown(svg(), { clientX: 100, clientY: 50, pointerId: 1, button: 0 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 40, pointerId: 1 });
    expect(value()).toHaveLength(3);
    fireEvent.keyDown(svg(), { key: 'Escape' });
    expect(value()).toEqual(ENDS);
  });
});

describe('a point inserted into an owner that makes it its own', () => {
  const press = () => fireEvent.pointerDown(svg(), { clientX: 100, clientY: 50, pointerId: 1, button: 0 });
  const move = (y: number) => fireEvent.pointerMove(document, { clientX: 100, clientY: y, pointerId: 1 });
  const up = (y: number) => fireEvent.pointerUp(document, { clientX: 100, clientY: y, pointerId: 1 });

  /** An owner that stores what `take` makes of each preview, or takes none with no `onInput`. */
  function taking(take: ((next: ControlPoint[]) => ControlPoint[]) | null) {
    const onChange = vi.fn();
    const onCancel = vi.fn();
    let set: (f: (v: ControlPoint[]) => ControlPoint[]) => void = () => {};
    let current = ENDS;
    function Owner(): ReactElement {
      const [value, setValue] = useState(ENDS);
      set = setValue;
      current = value;
      return (
        <CurveEditor
          value={value}
          onInput={take ? (next) => setValue(take(next)) : undefined}
          onChange={onChange}
          onCancel={onCancel}
          addPointMode="click-curve"
          width={200}
          height={100}
        />
      );
    }
    render(<Owner />);
    return { onChange, onCancel, value: () => current, edit: (f: (v: ControlPoint[]) => ControlPoint[]) => act(() => set(f)) };
  }
  const rounded = (next: ControlPoint[]): ControlPoint[] => next.map((p) => ({ ...p, x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 }));
  let ids = 0;
  const named = (next: ControlPoint[]): ControlPoint[] => next.map((p) => (p.id === undefined ? { ...p, id: `p${ids++}` } : p));
  const raised = (v: ControlPoint[]): ControlPoint[] => v.map((p, i) => (i === 0 ? { ...p, y: 0.3 } : p));

  it.each([['rounds', rounded], ['names', named]])('carries the drag on past a change to a sibling, where the owner %s its points', (_, take) => {
    const { onChange, onCancel, value, edit } = taking(take);
    press();
    move(40);
    edit(raised);
    move(30);
    up(30);
    expect(onCancel).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(value()).toHaveLength(3);
    expect(value()[0]!.y).toBe(0.3);
    expect(value()[1]!.y).toBeCloseTo(0.7);
  });

  it('keeps the id the owner gave it through the drag', () => {
    const { value } = taking(named);
    press();
    const { id } = value()[1]!;
    expect(id).toBeDefined();
    move(40);
    move(30);
    up(30);
    expect(value()[1]!.id).toBe(id);
  });

  it('takes a list the owner changed all over as its answer, and inserts no second point', () => {
    const { value } = taking((next) => next.map((p, i) => ({ x: p.x, y: p.y + (i === 1 ? 0 : 0.01) })));
    press();
    expect(anchors()).toHaveLength(3);
    expect(value()).toHaveLength(3);
    move(40);
    move(30);
    expect(anchors()).toHaveLength(3);
    up(30);
    expect(value()).toHaveLength(3);
    expect(value()[1]!.y).toBeCloseTo(0.7);
  });

  it('ends, and leaves the list alone, where the owner added points of its own around it', () => {
    const { value } = taking((next) => [...next.map((p) => ({ ...p })), { x: 2, y: 2 }]);
    press();
    const taken = value();
    expect(taken).toHaveLength(4);
    move(40);
    up(40);
    expect(value()).toBe(taken);
  });

  it('is not taken to be a point an owner with no onInput adds', () => {
    const { onChange, edit } = taking(null);
    press();
    edit((v) => [...v, { x: 1.5, y: 1.5 }]);
    move(30);
    up(30);
    expect(onChange).toHaveBeenCalledTimes(1);
    const [next] = onChange.mock.calls[0] as [ControlPoint[]];
    expect(next).toHaveLength(4);
    expect(next[1]!.y).toBeCloseTo(0.7);
    expect(next[3]).toEqual({ x: 1.5, y: 1.5 });
  });
});
