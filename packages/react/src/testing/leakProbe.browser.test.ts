import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { installLeakProbe, type LeakProbe } from './leakProbe';

let frame: HTMLIFrameElement;
let probe: LeakProbe;
beforeEach(() => {
  frame = document.body.appendChild(document.createElement('iframe'));
  frame.style.width = '300px';
  probe = installLeakProbe({ windows: [frame.contentWindow!] });
});
afterEach(() => {
  probe.restore();
  frame.remove();
});

const win = () => frame.contentWindow as Window & typeof globalThis;

it('leaves a watched frame its own observers, which deliver and are counted', async () => {
  const w = win();
  const resized = vi.fn();
  const seen = vi.fn();
  const before = probe.live().length;
  const observers = [new w.ResizeObserver(resized), new w.IntersectionObserver(seen)];
  for (const observer of observers) observer.observe(w.document.body);
  await vi.waitFor(() => expect(resized).toHaveBeenCalled());
  await vi.waitFor(() => expect(seen).toHaveBeenCalled());
  expect(probe.live().length).toBe(before + 2);
  for (const observer of observers) observer.disconnect();
  expect(probe.live().length).toBe(before);
});

it('leaves a watched frame its own media lists, which change and are counted once each', async () => {
  const w = win();
  const before = probe.live().length;
  const list = w.matchMedia('(min-width: 200px)');
  const [first, second, third] = [vi.fn(), vi.fn(), vi.fn()];
  list.addEventListener('change', first, { once: true });
  list.addListener(second);
  list.onchange = third;
  expect(list.matches).toBe(true);
  expect(list).toBeInstanceOf(w.EventTarget);
  expect(probe.live().slice(before).map((r) => r.kind)).toEqual(['media', 'media', 'media']);
  frame.style.width = '100px';
  await vi.waitFor(() => expect(third).toHaveBeenCalledOnce());
  expect(first).toHaveBeenCalledOnce();
  expect(second).toHaveBeenCalledOnce();
  expect(probe.live().length).toBe(before + 2);
  list.removeListener(second);
  list.onchange = null;
  expect(probe.live().length).toBe(before);
});
