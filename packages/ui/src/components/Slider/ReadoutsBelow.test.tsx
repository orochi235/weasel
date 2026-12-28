import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { ReadoutsBelow } from './ReadoutsBelow';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('restacks the frame after a readout alone changes size, as a font load or a custom readout makes it', () => {
  const observed = new Set<Element>();
  let notify = (): void => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(cb: () => void) { notify = cb; }
    observe(el: Element) { observed.add(el); }
    disconnect() { observed.clear(); }
  });
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb));
  let width = 10;
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.readout ? width : 100; });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => 12);
  // Laid out at its `left`, read as px.
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) { return Number.parseFloat(this.style.left) || 0; });
  const { container } = render(
    <ReadoutsBelow readouts={[{ key: 'a', fraction: 0.4, content: 'a' }, { key: 'b', fraction: 0.6, content: 'b' }]} place={(f) => ({ left: `${f * 100}px` })} />,
  );
  const items = [...container.querySelectorAll<HTMLElement>('[data-readout]')];
  expect(items.map((el) => el.style.top)).toEqual(['0px', '0px']);
  width = 30;
  expect(items.every((el) => observed.has(el))).toBe(true);
  act(() => notify());
  // Written inside the observer, the row's new height would be a ResizeObserver loop.
  expect(items.map((el) => el.style.top)).toEqual(['0px', '0px']);
  act(() => { for (const frame of frames.splice(0)) frame(0); });
  expect(items.map((el) => el.style.top)).toEqual(['0px', '12px']);
});

it('takes no room when every readout is empty', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
  const { container } = render(<ReadoutsBelow readouts={[{ key: 'a', fraction: 0.4, content: null }]} place={(f) => ({ left: `${f * 100}px` })} />);
  expect((container.firstElementChild as HTMLElement).dataset.empty).toBe('');
});

it('reserves only the tallest readout in each row', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return this.dataset.readout ? 40 : 100; });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) { return Number(this.textContent); });
  const { container } = render(
    <ReadoutsBelow readouts={[12, 12, 60].map((height, i) => ({ key: String(i), fraction: 0.5, content: height }))} place={() => ({ left: '50px' })} />,
  );
  const items = [...container.querySelectorAll<HTMLElement>('[data-readout]')];
  expect(items.map((el) => el.style.top)).toEqual(['0px', '12px', '24px']);
  expect(items[0]!.parentElement!.style.height).toBe('84px');
});
