import type { LensSourceHandle, LensSourceRequest } from '@weasel-js/labkit/loupe';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type ForgeComparison, resolveComparison } from './conditions';
import { createLiveLenses } from './liveLenses';
import { createLiveSource } from './liveSource';
import { contrastAt } from './readouts';
import { topmostIn } from './paintedColor';

// The readouts read the main story when a lens compares nothing, so that story is what the source must hear from.

let slot: HTMLElement;
let left: HTMLElement;
let right: HTMLElement;
let handle: LensSourceHandle<ForgeComparison> | null;
let heard: number;

const story = (id: string) => {
  const host = document.body.appendChild(document.createElement('div'));
  host.dataset.fgHost = id;
  host.append(document.createElement('p'));
  return host;
};

const request = (x: number, conditions: ForgeComparison | null): LensSourceRequest<ForgeComparison> => ({
  lensId: 'a',
  reticle: { x, y: 10 },
  factor: 4,
  size: { width: 160, height: 160 },
  slotScale: { x: 1, y: 1 },
  conditions,
  dpr: 1,
});

function attach(
  x: number,
  conditions: ForgeComparison | null,
  schedule?: (run: () => void) => void,
  lenses = createLiveLenses(),
) {
  const source = createLiveSource(
    lenses,
    resolveComparison,
    () => ({
      base: { mode: 'light' },
      ctx: { declarations: {}, modeGlobal: 'mode', prefersDark: false, labMode: 'light' },
    }),
    schedule,
  );
  source.subscribe(() => {
    heard += 1;
  });
  handle = source.attach(slot, request(x, conditions));
  return { handle, source };
}

const settle = () => new Promise<void>((done) => queueMicrotask(done));

beforeEach(() => {
  heard = 0;
  handle = null;
  slot = document.body.appendChild(document.createElement('div'));
  left = story('t1');
  right = story('t2');
  // jsdom does no hit-testing: `left` answers left of x = 500, `right` to the right of it.
  document.elementsFromPoint = (x: number) => [x < 500 ? left : right, document.body];
});

afterEach(() => {
  handle?.detach();
  for (const el of [slot, left, right]) el.remove();
});

it('tells its readers when the story under an uncompared lens changes', async () => {
  attach(100, null);
  await settle();
  heard = 0;
  left.querySelector('p')!.className = 'open';
  await settle();
  expect(heard).toBeGreaterThan(0);
});

it('tells its readers when the pointer or focus moves inside the story under an uncompared lens', () => {
  attach(100, null);
  heard = 0;
  const p = left.querySelector('p')!;
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout', 'transitionend']) {
    p.dispatchEvent(new Event(type, { bubbles: true }));
  }
  expect(heard).toBe(5);
});

it('stays quiet when a readout reads a still story, and hears a change made beside the reading', async () => {
  attach(100, null);
  await settle();
  heard = 0;
  const read = () => contrastAt('live', { within: left, point: { x: 100, y: 10 } });
  read();
  await settle();
  expect(heard).toBe(0);
  read();
  left.querySelector('p')!.className = 'open';
  read();
  await settle();
  expect(heard).toBe(1);
});

it('tells its readers nothing when a readout hit-tests the story or the copy, and still hears a change made beside one', async () => {
  attach(100, null);
  const copy = slot.querySelector<HTMLElement>('.fg-lens-live')!.appendChild(document.createElement('div'));
  await settle();
  heard = 0;
  topmostIn(left, { x: 100, y: 10 });
  topmostIn(copy, { x: 100, y: 10 });
  await settle();
  expect(heard).toBe(0);
  topmostIn(left, { x: 100, y: 10 });
  left.setAttribute('data-state', 'open');
  await settle();
  expect(heard).toBeGreaterThan(0);
});

it('follows the reticle to the story now under it', async () => {
  const { handle: h } = attach(100, null);
  h.update(request(600, null));
  await settle();
  heard = 0;
  left.querySelector('p')!.className = 'open';
  left.dispatchEvent(new Event('pointerover', { bubbles: true }));
  await settle();
  expect(heard).toBe(0);
  right.querySelector('p')!.className = 'open';
  await settle();
  expect(heard).toBeGreaterThan(0);
});

it('stops listening to the story once it compares something, and once detached', async () => {
  const { handle: h } = attach(100, null);
  h.update(request(100, { kind: 'opposite-mode' }));
  await settle();
  heard = 0;
  left.querySelector('p')!.className = 'open';
  left.dispatchEvent(new Event('pointerover', { bubbles: true }));
  await settle();
  expect(heard).toBe(0);
  h.update(request(100, null));
  h.detach();
  handle = null;
  left.querySelector('p')!.className = 'shut';
  left.dispatchEvent(new Event('pointerover', { bubbles: true }));
  await settle();
  expect(heard).toBe(0);
});

it('tells its readers once per frame, however many changes the frame holds', async () => {
  const frames: (() => void)[] = [];
  attach(100, null, (run) => frames.push(run));
  await settle();
  for (const run of frames.splice(0)) run();
  heard = 0;
  const p = left.querySelector('p')!;
  p.className = 'open';
  p.dispatchEvent(new Event('pointerover', { bubbles: true }));
  slot.querySelector('.fg-lens-live')!.append(document.createElement('span'));
  await settle();
  p.className = 'shut';
  await settle();
  expect(heard).toBe(0);
  expect(frames).toHaveLength(1);
  for (const run of frames.splice(0)) run();
  expect(heard).toBe(1);
  // A change after the frame asks for the next one.
  p.className = 'open';
  await settle();
  expect(frames).toHaveLength(1);
});

it('posts a new request when the host under a still reticle is resized, so the copy lays out at its new size', () => {
  const lenses = createLiveLenses();
  let width = 400;
  Object.defineProperty(left, 'offsetWidth', { configurable: true, get: () => width });
  Object.defineProperty(left, 'offsetHeight', { configurable: true, get: () => 300 });
  const { source } = attach(100, null, undefined, lenses);
  const before = lenses.forTrial('t1')[0];
  expect(before?.hit).toMatchObject({ width: 400, height: 300 });
  width = 600;
  source.remeasure();
  const after = lenses.forTrial('t1')[0];
  expect(after).not.toBe(before);
  expect(after?.hit).toMatchObject({ width: 600, height: 300 });
});

it('looks again when the host under it is resized, with no window resize to say so', () => {
  const observers: { fn: () => void; watched: Set<Element> }[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      watched = new Set<Element>();
      constructor(public fn: () => void) {
        observers.push(this);
      }
      observe(el: Element) {
        this.watched.add(el);
      }
      unobserve(el: Element) {
        this.watched.delete(el);
      }
      disconnect() {}
    },
  );
  try {
    const lenses = createLiveLenses();
    let width = 400;
    Object.defineProperty(left, 'offsetWidth', { configurable: true, get: () => width });
    attach(100, null, undefined, lenses);
    width = 600;
    for (const o of observers) if (o.watched.has(left)) o.fn();
    expect(lenses.forTrial('t1')[0]?.hit.width).toBe(600);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('withdraws the request a cell stood under when a comparison turns on or off under the same handle', () => {
  const lenses = createLiveLenses();
  const { handle: h } = attach(100, null, undefined, lenses);
  expect(lenses.forTrial('t1').map((r) => r.lensId)).toEqual(['a']);
  h.update(request(100, { kind: 'opposite-mode' }));
  expect(lenses.forTrial('t1').map((r) => r.lensId)).toEqual(['a~compared']);
  h.update(request(100, null));
  expect(lenses.forTrial('t1').map((r) => r.lensId)).toEqual(['a']);
  h.detach();
  handle = null;
  expect(lenses.forTrial('t1')).toEqual([]);
});
