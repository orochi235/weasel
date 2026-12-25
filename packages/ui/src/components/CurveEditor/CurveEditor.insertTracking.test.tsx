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
