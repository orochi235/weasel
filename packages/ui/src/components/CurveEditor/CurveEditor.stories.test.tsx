import { fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import meta, { TwoDimPath } from './CurveEditor.stories';

const Interactive = meta.component!;
const xs = () => Array.from(document.querySelectorAll('[data-anchor-index]'), (el) => (
  el.hasAttribute('cx')
    ? Number(el.getAttribute('cx'))
    : Number(el.getAttribute('x')) + Number(el.getAttribute('width')) / 2
));
const story = (constrain: 'none' | 'function', initial = TwoDimPath.args!.initial!) => (
  <Interactive
    initial={initial}
    domain="2d"
    endpoints="free"
    addPointMode="never"
    interpolation="linear"
    showGrid={false}
    showAxes={false}
    fillSide="none"
    hideNonInteractive={false}
    constrain={constrain}
    width={400}
  />
);

it('separates coincident x positions when enabling the function constraint', () => {
  const initial = [{ x: 0, y: 0 }, { x: 1, y: 0.5 }, { x: 1, y: 1 }];
  const { rerender } = render(story('none', initial));
  expect(xs()).toEqual([0, 400, 400]);
  rerender(story('function', initial));
  expect(xs()[1]).toBeCloseTo(399.6);
  expect(xs()[2]).toBe(400);
});

it('orders points restored by undo while the function constraint is enabled', () => {
  const { rerender } = render(story('none'));
  const svg = document.querySelector('svg')!;
  const drag = (from: number, to: number, y: number) => {
    fireEvent.pointerDown(svg, { clientX: from, clientY: y, button: 0, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: to, clientY: y, pointerId: 1, buttons: 1 });
    fireEvent.pointerUp(document, { clientX: to, clientY: y, pointerId: 1 });
  };
  drag(120, 320, 40);
  expect(xs()[1]).toBeGreaterThan(xs()[2]);
  drag(320, 340, 40);
  rerender(story('function'));
  expect(fireEvent.keyDown(svg, { key: 'z', ctrlKey: true })).toBe(false);
  expect(xs()[2]).toBeCloseTo(320);
  expect(xs()[1]).toBeCloseTo(280);
});

it('hides interpolation when the function constraint controls it', () => {
  expect(meta.argTypes!.interpolation!.if).toMatchObject({ arg: 'constrain', neq: 'function' });
});
