import { describe, expect, it, vi } from 'vitest';
import { useState, type ReactElement } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { CurveEditor, type ControlPoint } from './CurveEditor';

const INITIAL: ControlPoint[] = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }];

const middle = (): Element => document.querySelectorAll('[data-anchor-index]')[1];
const dragMiddle = (x: number, y: number): void => {
  fireEvent.pointerDown(middle(), { clientX: 100, clientY: 50, pointerId: 1, buttons: 1 });
  fireEvent.pointerMove(document, { clientX: x, clientY: y, pointerId: 1, buttons: 1 });
  fireEvent.pointerUp(document, { clientX: x, clientY: y, pointerId: 1 });
};

function Rounding({ onChange }: { onChange?: (next: ControlPoint[]) => void }): ReactElement {
  const [value, setValue] = useState(INITIAL);
  return (
    <CurveEditor
      value={value}
      onInput={(next) => setValue(next.map((p) => ({ ...p, y: Math.round(p.y * 4) / 4 })))}
      onChange={onChange}
      width={200}
      height={100}
    />
  );
}

describe('CurveEditor — value is the source of truth between gestures', () => {
  it('draws the value again after a drag the consumer declined', () => {
    render(<CurveEditor value={INITIAL} onInput={() => {}} width={200} height={100} />);
    dragMiddle(120, 30);
    expect([middle().getAttribute('cx'), middle().getAttribute('cy')]).toEqual(['100', '50']);
  });

  it('draws the value the consumer normalized once the drag ends', () => {
    render(<Rounding />);
    dragMiddle(100, 32);
    expect(Number(middle().getAttribute('cy'))).toBeCloseTo(25);
  });

  it('follows the pointer, not the value, while the drag is live', () => {
    render(<Rounding />);
    fireEvent.pointerDown(middle(), { clientX: 100, clientY: 50, pointerId: 1, buttons: 1 });
    fireEvent.pointerMove(document, { clientX: 100, clientY: 32, pointerId: 1, buttons: 1 });
    expect(Number(middle().getAttribute('cy'))).toBeCloseTo(32);
    fireEvent.pointerUp(document, { clientX: 100, clientY: 32, pointerId: 1 });
  });

  it('commits the points the consumer normalized, which it draws once the drag ends', () => {
    const onChange = vi.fn();
    render(<Rounding onChange={onChange} />);
    // y 0.68, which the consumer rounds to 0.75.
    dragMiddle(100, 32);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0][1]).toEqual({ x: 0.5, y: 0.75 });
  });
});

it('draws owner changes to other anchors while holding a pointer draft', () => {
  const onInput = vi.fn();
  const plot = (value: ControlPoint[]) => (
    <CurveEditor value={value} onInput={onInput} width={200} height={100} constrain="function" />
  );
  const { rerender } = render(plot(INITIAL));
  fireEvent.pointerDown(middle(), { clientX: 100, clientY: 50, pointerId: 1, buttons: 1 });
  fireEvent.pointerMove(document, { clientX: 110, clientY: 40, pointerId: 1, buttons: 1 });
  rerender(plot([...INITIAL.slice(0, 2), { x: 0.7, y: 0.8 }]));
  expect(Number(middle().getAttribute('cy'))).toBeCloseTo(40);
  expect(document.querySelector('[data-anchor-index="2"]')?.getAttribute('aria-label')).toBe('Point 3 at 0.7, 0.8');
  fireEvent.pointerMove(document, { clientX: 160, clientY: 40, pointerId: 1, buttons: 1 });
  expect(onInput.mock.lastCall?.[0][1].x).toBeCloseTo(0.699);
  fireEvent.pointerUp(document, { clientX: 160, clientY: 40, pointerId: 1 });
});
