import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { arcShape, lineShape, trackRun } from '@weasel-js/geom';
import { ReadoutsAlong } from './ReadoutsAlong';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Lays each readout out at its `left` and `top`, read as px, `width` wide and 12 px tall, its center carried 20 px
 *  straight down by its transform, as a browser lays out a run along a straight line. */
function layOut(width: () => number): void {
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
    if (!(el as HTMLElement).dataset?.readout) return real(el, pseudo);
    return { transform: `matrix(1, 0, 0, 1, ${-width() / 2}, ${20 - 6})` } as CSSStyleDeclaration;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(width);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => 12);
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return Number.parseFloat(this.style.left) || 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (this: HTMLElement) { return Number.parseFloat(this.style.top) || 0; });
}

const line = trackRun(lineShape({ x: 0, y: 50 }, { x: 100, y: 50 }));
const ring = trackRun(arcShape({ center: { x: 100, y: 300 }, radius: 100, start: 0, end: 0 }));
const band = { current: null };

const drops = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>('[data-readout]')].map((el) => el.style.getPropertyValue('--drop'));

it('restacks its rows when a readout changes size after layout, as a font load makes it', () => {
  let notify = (): void => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: () => void) { notify = cb; }
    observe() {}
    disconnect() {}
  });
  let width = 10;
  layOut(() => width);
  const { container } = render(
    <ReadoutsAlong run={line} band={band} readouts={[{ key: '1', fraction: 0.4, content: 'a' }, { key: '2', fraction: 0.6, content: 'b' }]} place={(g) => ({ left: `${g * 100}px`, top: '50px' })} />,
  );
  expect(drops(container)).toEqual(['0px', '0px']);
  width = 30;
  act(() => notify());
  expect(drops(container)).toEqual(['0px', '16px']);
});

it('steps apart the readouts at the two ends of a ring, which render at one spot', () => {
  layOut(() => 20);
  const { container } = render(
    <ReadoutsAlong run={ring} band={band} readouts={[{ key: '3', fraction: 0, content: 'a' }, { key: '4', fraction: 1, content: 'b' }]} place={() => ({ left: '100px', top: '200px' })} />,
  );
  expect(drops(container)).toEqual(['0px', '16px']);
});

it('stacks the readouts it can measure when another is empty', () => {
  layOut(() => 20);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.textContent ? 20 : 0; });
  const { container } = render(
    <ReadoutsAlong
      run={ring}
      band={band}
      readouts={[{ key: '5', fraction: 0, content: 'a' }, { key: '6', fraction: 0, content: null }, { key: '7', fraction: 1, content: 'b' }]}
      place={() => ({ left: '100px', top: '200px' })}
    />,
  );
  expect(drops(container)).toEqual(['0px', '0px', '16px']);
});
