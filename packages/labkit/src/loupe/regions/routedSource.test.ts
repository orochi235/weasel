import { createEmitter } from '@weasel-js/registry';

import { afterEach, describe, expect, it, vi } from 'vitest';
import { LENS_DEFAULTS } from '../lens/lensTypes';
import {
  captureStatus,
  type LensSource,
  type LensSourceRequest,
  NO_CAPTURE,
  requestsOf,
  resolveSource,
  unavailableText,
} from '../sources/lensSource';
import { createLensRegions } from './lensRegions';
import { LENS_COPY_ATTR } from './probeUnderLens';
import { createRoutedSource, noRegionOffers } from './routedSource';

type Fake = LensSource<null> & {
  attached: HTMLElement[];
  updates: LensSourceRequest<null>[];
  detached: number;
};

function fakeSource(name: string, kind: 'live' | 'pixels' = 'live'): Fake {
  const s: Fake = {
    kind,
    ...(kind !== 'live'
      ? { produces: 'pixels', capture: async () => ({ reason: 'no test capture' }) }
      : { produces: 'dom' }),
    label: () => name,
    status: () => true,
    subscribe: () => () => {},
    sample: () => `#${name}`,
    attached: [],
    updates: [],
    detached: 0,
    attach(slot) {
      s.attached.push(slot);
      return {
        update: (r) => s.updates.push(r),
        detach: () => {
          s.detached++;
        },
      };
    },
  };
  return s;
}

const request = (x: number, y: number): LensSourceRequest<null> => ({
  lensId: 'a',
  reticle: { x, y },
  factor: 4,
  size: { width: 40, height: 40 },
  slotScale: { x: 1, y: 1 },
  conditions: null,
  dpr: 1,
});

/** Lays out `left` over x < 100 and `right` over x ≥ 100, with `leaf` inside `left` over y ≥ 50. */
function page() {
  const left = document.createElement('div');
  const right = document.createElement('div');
  const leaf = document.createElement('span');
  left.append(leaf);
  const layer = document.createElement('div');
  layer.className = 'lk-lens-layer';
  const slot = document.createElement('div');
  layer.append(slot);
  document.body.append(left, right, layer);
  const copy = document.createElement('div');
  copy.setAttribute(LENS_COPY_ATTR, '');
  vi.spyOn(document, 'elementsFromPoint').mockImplementation((x, y) => {
    const under = x < 100 ? (y >= 50 ? [leaf, left] : [left]) : [right];
    return [copy, ...under, document.body];
  });
  return { left, right, leaf, slot };
}

// jsdom has no elementsFromPoint to spy on until one is defined.
if (!document.elementsFromPoint) document.elementsFromPoint = () => [];

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('createRoutedSource', () => {
  it('hands the slot to the source of the region under the reticle', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const stack = fakeSource('stack');
    regions.register(left, { live: stack });
    const routed = createRoutedSource(regions, 'live', fakeSource('clone'));
    routed.attach(slot, request(10, 10));
    expect(stack.attached).toEqual([slot]);
    expect(routed.label(request(10, 10))).toBe('stack');
  });

  it('moves the slot to another region when the reticle crosses into it', () => {
    const { left, right, slot } = page();
    const regions = createLensRegions<null>();
    const a = fakeSource('a');
    const b = fakeSource('b');
    regions.register(left, { live: a });
    regions.register(right, { live: b });
    const routed = createRoutedSource(regions, 'live', null);
    const handle = routed.attach(slot, request(10, 10));
    handle.update(request(20, 10));
    expect(a.updates).toHaveLength(1);
    handle.update(request(150, 10));
    expect(a.detached).toBe(1);
    expect(b.attached).toEqual([slot]);
    handle.detach();
    expect(b.detached).toBe(1);
  });

  it('routes a still lens again on remeasure, and tells subscribers when its source changed', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const stack = fakeSource('stack');
    const clone = fakeSource('clone');
    regions.register(left, { live: stack });
    const routed = createRoutedSource(regions, 'live', clone);
    // The region is registered but takes no pointer yet, so the first probe misses it.
    const probe = vi.mocked(document.elementsFromPoint);
    const laidOut = probe.getMockImplementation();
    probe.mockImplementation(() => [document.body]);
    routed.attach(slot, request(10, 10));
    expect(clone.attached).toEqual([slot]);
    const told = vi.fn();
    routed.subscribe(told);
    if (laidOut) probe.mockImplementation(laidOut);
    routed.remeasure();
    expect(clone.detached).toBe(1);
    expect(stack.attached).toEqual([slot]);
    expect(told).toHaveBeenCalledTimes(1);
    routed.remeasure();
    expect(told).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a slot', true],
    ['no slot', false],
  ])("routes past another lab's lens hit box over a region, with %s", (_, slotted) => {
    const { left, slot } = page();
    // A second lab's layer, ahead of this one's in the document, whose parked lens takes the pointer over `left`.
    const otherLayer = document.createElement('div');
    otherLayer.className = 'lk-lens-layer';
    const hitBox = document.createElement('div');
    otherLayer.append(hitBox);
    document.body.prepend(otherLayer);
    vi.mocked(document.elementsFromPoint).mockImplementation(() => [hitBox, left, document.body]);
    const regions = createLensRegions<null>();
    const stack = fakeSource('aaaaaa');
    regions.register(left, { live: stack });
    const routed = createRoutedSource(regions, 'live', fakeSource('bbbbbb'));
    if (slotted) {
      routed.attach(slot, request(10, 10));
      expect(stack.attached).toEqual([slot]);
    } else expect(routed.sample?.({ x: 10, y: 10 })).toBe('#aaaaaa');
  });

  it('routes to a region inside an open shadow root, and walks out of the root past one without the kind', () => {
    const { slot } = page();
    const outer = document.createElement('div');
    const host = document.createElement('div');
    outer.append(host);
    document.body.append(outer);
    const root = host.attachShadow({ mode: 'open' });
    const region = document.createElement('div');
    const leaf = document.createElement('span');
    region.append(leaf);
    root.append(region);
    vi.mocked(document.elementsFromPoint).mockImplementation(() => [host, outer, document.body]);
    // A root's hit test answers its own host and the page outside it too.
    root.elementsFromPoint = () => [leaf, region, host, outer, document.body];
    const regions = createLensRegions<null>();
    const inner = fakeSource('aaaaaa');
    const enclosing = fakeSource('bbbbbb', 'pixels');
    regions.register(outer, { pixels: enclosing });
    regions.register(region, { live: inner });
    createRoutedSource(regions, 'live', null).attach(slot, request(10, 10));
    expect(inner.attached).toEqual([slot]);
    createRoutedSource(regions, 'pixels', null).attach(slot, request(10, 10));
    expect(enclosing.attached).toEqual([slot]);
  });

  it('leaves a cell unrouted when its source throws on attach, and retries it on the next update', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const flaky = fakeSource('flaky');
    const attach = flaky.attach;
    let fail = true;
    flaky.attach = (s, r) => {
      if (fail) throw new Error('not yet');
      return attach(s, r);
    };
    const routed = createRoutedSource(regions, 'live', null);
    const handle = routed.attach(slot, request(150, 10));
    regions.register(left, { live: flaky });
    expect(() => handle.update(request(10, 10))).toThrow('not yet');
    fail = false;
    handle.update(request(10, 10));
    expect(flaky.attached).toEqual([slot]);
    expect(routed.label(request(10, 10))).toBe('flaky');
    handle.update(request(12, 10));
    expect(flaky.updates).toHaveLength(1);
  });

  it('keeps no cell when the first attach throws, so a later lens reads its own', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const flaky = fakeSource('flaky');
    const attach = flaky.attach;
    let tries = 0;
    flaky.attach = (s, r) => {
      tries++;
      if (tries === 1) throw new Error('refused');
      return attach(s, r);
    };
    regions.register(left, { live: flaky });
    const routed = createRoutedSource(regions, 'live', null);
    expect(() => routed.attach(slot, request(10, 10))).toThrow('refused');
    // No cell is left for a registry change to route again.
    regions.register(document.createElement('div'), {});
    expect(tries).toBe(1);
    const other = document.createElement('div');
    routed.attach(other, request(10, 10));
    expect(flaky.attached).toEqual([other]);
  });

  it('ignores an update on a detached handle', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const stack = fakeSource('stack');
    regions.register(left, { live: stack });
    const routed = createRoutedSource(regions, 'live', null);
    const handle = routed.attach(slot, request(10, 10));
    handle.detach();
    handle.update(request(10, 10));
    expect(stack.attached).toEqual([slot]);
    expect(stack.updates).toHaveLength(0);
    expect(stack.detached).toBe(1);
  });

  it('re-routes a still lens before telling a subscriber that a region left, whoever subscribed first', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const off = regions.register(left, { live: fakeSource('stack') });
    const routed = createRoutedSource(regions, 'live', fakeSource('clone'));
    const heard: string[] = [];
    routed.subscribe(() => heard.push(routed.label(request(10, 10))));
    routed.attach(slot, request(10, 10));
    off();
    expect(heard).toEqual(['clone']);
  });

  it('tells a pixels subscriber on every remeasure, so a capture with no cell attached is taken again', async () => {
    const { left, right } = page();
    const regions = createLensRegions<null>();
    const a = fakeSource('a', 'pixels');
    const b = fakeSource('b', 'pixels');
    a.capture = async () => ({ reason: 'from a' });
    b.capture = async () => ({ reason: 'from b' });
    regions.register(left, { pixels: a });
    regions.register(right, { pixels: b });
    const routed = createRoutedSource(regions, 'pixels', null);
    const captures: unknown[] = [];
    routed.subscribe(() => void routed.capture?.(request(10, 10)).then((c) => captures.push(c)));
    expect(await routed.capture?.(request(10, 10))).toEqual({ reason: 'from a' });
    // The page scrolls `right` under the still reticle.
    vi.mocked(document.elementsFromPoint).mockImplementation(() => [right, document.body]);
    routed.remeasure();
    await vi.waitFor(() => expect(captures).toEqual([{ reason: 'from b' }]));
  });

  it("captures from the region under the capture's own reticle, ahead of the cell's last update", async () => {
    const { left, right, slot } = page();
    const regions = createLensRegions<null>();
    const a = fakeSource('a', 'pixels');
    const b = fakeSource('b', 'pixels');
    a.capture = async () => ({ reason: 'from a' });
    b.capture = async () => ({ reason: 'from b' });
    regions.register(left, { pixels: a });
    regions.register(right, { pixels: b });
    const routed = createRoutedSource(regions, 'pixels', null);
    routed.attach(slot, request(10, 10));
    expect(await routed.capture?.(request(150, 10))).toEqual({ reason: 'from b' });
  });

  it('walks out past a region whose source cannot answer, to the enclosing one, and says why where none can', () => {
    const { left, leaf, slot } = page();
    const regions = createLensRegions<null>();
    const outer = fakeSource('outer');
    const inner = { ...fakeSource('inner'), status: () => 'inner is down' };
    regions.register(left, { live: outer });
    regions.register(leaf, { live: inner });
    const routed = createRoutedSource(regions, 'live', null);
    routed.attach(slot, request(10, 60));
    expect(outer.attached).toEqual([slot]);
    expect(routed.status({ lensId: 'a', reticle: { x: 10, y: 60 } })).toBe(true);
    outer.status = () => 'outer is down';
    expect(routed.status({ lensId: 'b', reticle: { x: 10, y: 60 } })).toBe('inner is down');
  });

  it('answers status for the region under a lens, so a Pixels lens over a DOM trial falls back to Live', () => {
    const { left, right } = page();
    const regions = createLensRegions<null>();
    regions.register(left, {
      pixels: fakeSource('canvas', 'pixels'),
      live: fakeSource('canvas-live'),
    });
    regions.register(right, { live: fakeSource('dom') });
    const pixels = createRoutedSource(regions, 'pixels', null);
    const live = createRoutedSource(regions, 'live', null);
    expect(pixels.status()).toBe(true);
    const overDom = { lensId: 'a', reticle: { x: 150, y: 10 } };
    expect(pixels.status(overDom)).toBe(noRegionOffers('pixels'));
    expect(resolveSource('pixels', { live, pixels }, overDom)).toEqual({
      source: live,
      reason: unavailableText('pixels', noRegionOffers('pixels')),
    });
    expect(
      resolveSource('pixels', { live, pixels }, { lensId: 'a', reticle: { x: 10, y: 10 } }).source,
    ).toBe(pixels);
  });

  it('makes one cell and offers no capture for a DOM Revision delegate', () => {
    const { left, right } = page();
    const regions = createLensRegions<null>();
    const dom = { ...fakeSource('dom'), kind: 'revision' as const };
    regions.register(left, { revision: dom });
    regions.register(right, {
      revision: { ...fakeSource('shot', 'pixels'), kind: 'revision' as const },
    });
    const routed = createRoutedSource(regions, 'revision', null);
    const settings = { ...LENS_DEFAULTS, dprs: [1, 2] };
    const lens = { lensId: 'a' } as Parameters<typeof requestsOf>[1];
    const size = { width: 40, height: 40 };
    const scale = { x: 1, y: 1 };
    expect(requestsOf(routed, lens, settings, { x: 10, y: 10 }, size, scale)).toHaveLength(1);
    expect(requestsOf(routed, lens, settings, { x: 150, y: 10 }, size, scale)).toHaveLength(2);
    expect(captureStatus(routed, { lensId: 'a', reticle: { x: 10, y: 10 } })).toBe(NO_CAPTURE);
    expect(captureStatus(routed, { lensId: 'a', reticle: { x: 150, y: 10 } })).toBe(true);
  });

  it('routes a still lens again when an offered source starts answering, and only on a change', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    let up = false;
    const listeners = new Set<() => void>();
    const stack: Fake = {
      ...fakeSource('stack'),
      status: () => (up ? true : 'not painted yet'),
      subscribe: (fn) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
    };
    regions.register(left, { live: stack });
    const clone = fakeSource('clone');
    const routed = createRoutedSource(regions, 'live', clone);
    routed.attach(slot, request(10, 10));
    expect(clone.attached).toEqual([slot]);
    const probe = vi.mocked(document.elementsFromPoint);
    const before = probe.mock.calls.length;
    for (const fn of listeners) fn();
    expect(probe.mock.calls.length).toBe(before);
    up = true;
    for (const fn of [...listeners]) fn();
    expect(clone.detached).toBe(1);
  });

  it('uses the fallback over no region', () => {
    const { slot } = page();
    const regions = createLensRegions<null>();
    const clone = fakeSource('clone');
    const routed = createRoutedSource(regions, 'live', clone);
    routed.attach(slot, request(150, 10));
    expect(clone.attached).toEqual([slot]);
  });

  it('resolves nested regions to the innermost, and walks out past one without the kind', () => {
    const { left, leaf, slot } = page();
    const regions = createLensRegions<null>();
    const outer = fakeSource('outer', 'pixels');
    const inner = fakeSource('inner');
    regions.register(left, { live: fakeSource('outer-live'), pixels: outer });
    regions.register(leaf, { live: inner });
    createRoutedSource(regions, 'live', null).attach(slot, request(10, 60));
    expect(inner.attached).toEqual([slot]);
    createRoutedSource(regions, 'pixels', null).attach(slot, request(10, 60));
    expect(outer.attached).toEqual([slot]);
  });

  it('re-routes a still lens when a region mounts under it', () => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const clone = fakeSource('clone');
    const routed = createRoutedSource(regions, 'live', clone);
    routed.attach(slot, request(10, 10));
    const stack = fakeSource('stack');
    regions.register(left, { live: stack });
    expect(clone.detached).toBe(1);
    expect(stack.attached).toEqual([slot]);
  });

  it('samples through the region under the point', () => {
    const { left } = page();
    const regions = createLensRegions<null>();
    regions.register(left, { live: fakeSource('aaaaaa') });
    const routed = createRoutedSource(regions, 'live', fakeSource('bbbbbb'));
    expect(routed.sample?.({ x: 10, y: 10 })).toBe('#aaaaaa');
    expect(routed.sample?.({ x: 150, y: 10 })).toBe('#bbbbbb');
  });

  it.each([
    ['attached', true],
    ['hollow', false],
  ])(
    'samples through a lens (%s) from the region it shows, wherever the point lies',
    (_, attached) => {
      const { left, right, slot } = page();
      const regions = createLensRegions<null>();
      regions.register(left, { pixels: fakeSource('aaaaaa', 'pixels') });
      regions.register(right, { live: fakeSource('bbbbbb') });
      const routed = createRoutedSource(
        regions,
        'live',
        createRoutedSource(regions, 'pixels', null),
      );
      if (attached) routed.attach(slot, request(90, 10));
      expect(routed.sample?.({ x: 110, y: 10 }, request(90, 10))).toBe('#aaaaaa');
      expect(routed.sample?.({ x: 110, y: 10 })).toBe('#bbbbbb');
    },
  );

  it('answers null through a lens whose region has no color at the point, not a neighbor’s', () => {
    const { left, right, slot } = page();
    const regions = createLensRegions<null>();
    regions.register(left, { live: { ...fakeSource('aaaaaa'), sample: () => null } });
    regions.register(right, { live: fakeSource('bbbbbb') });
    const routed = createRoutedSource(regions, 'live', null);
    routed.attach(slot, request(90, 10));
    expect(routed.sample?.({ x: 110, y: 10 }, request(90, 10))).toBeNull();
  });

  it('is available while a fallback is, or any region offers its kind, and says why otherwise', () => {
    const { left } = page();
    const regions = createLensRegions<null>();
    const routed = createRoutedSource(regions, 'pixels', null);
    expect(routed.status()).toBe(noRegionOffers('pixels'));
    regions.register(left, { pixels: fakeSource('p', 'pixels') });
    expect(routed.status()).toBe(true);
    expect(routed.produces).toBe('pixels');
    expect(typeof routed.capture).toBe('function');
    expect(createRoutedSource(regions, 'live', null).capture).toBeUndefined();
  });

  it('samples in the document the caller names, as a lab portaled into a popout registers its regions there', () => {
    const popout = document.implementation.createHTMLDocument('popout');
    const region = popout.createElement('div');
    popout.body.append(region);
    popout.elementsFromPoint = () => [region, popout.body];
    vi.spyOn(document, 'elementsFromPoint').mockImplementation(() => [document.body]);
    const regions = createLensRegions<null>();
    regions.register(region, { live: fakeSource('aaaaaa') });
    const routed = createRoutedSource(regions, 'live', null);
    expect(routed.sample?.({ x: 10, y: 10 }, undefined, popout)).toBe('#aaaaaa');
  });

  it('samples each window at its own point when the lab has regions in two documents', () => {
    const { left } = page();
    const popout = document.implementation.createHTMLDocument('popout');
    const away = popout.createElement('div');
    popout.body.append(away);
    popout.elementsFromPoint = () => [away, popout.body];
    const regions = createLensRegions<null>();
    // The popout's region registers first, which a guess from registration order would hit-test for both.
    regions.register(away, { live: fakeSource('bbbbbb') });
    regions.register(left, { live: fakeSource('aaaaaa') });
    const routed = createRoutedSource(regions, 'live', null);
    expect(routed.sample?.({ x: 10, y: 10 }, undefined, document)).toBe('#aaaaaa');
    expect(routed.sample?.({ x: 10, y: 10 }, undefined, popout)).toBe('#bbbbbb');
    expect(
      routed.sample?.({ x: 10, y: 10 }, { lensId: 'z', reticle: { x: 10, y: 10 }, doc: popout }),
    ).toBe('#bbbbbb');
  });
});

it('routes past a point-specific refusal and rechecks it on notification', () => {
  const { leaf, left, slot } = page();
  const regions = createLensRegions<null>();
  const inner = fakeSource('inner');
  const outer = fakeSource('outer');
  let refuses = true;
  let notify = () => {};
  inner.subscribe = (listener) => {
    notify = listener;
    return () => {};
  };
  inner.status = (at) => (at?.reticle.y === 60 && refuses ? 'blocked here' : true);
  regions.register(left, { live: outer });
  regions.register(leaf, { live: inner });
  const routed = createRoutedSource(regions, 'live', null);
  const req = request(20, 60);
  const handle = routed.attach(slot, req);
  expect(outer.attached).toEqual([slot]);
  refuses = false;
  notify();
  expect(inner.attached).toEqual([slot]);
  handle.detach();
});

it('passes the attached slot document to a nested fallback with no cell yet', () => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument;
  if (!doc) throw new Error('iframe has no document');
  const region = doc.createElement('div');
  const liveOnly = doc.createElement('div');
  const slot = doc.createElement('div');
  doc.body.append(region, liveOnly, slot);
  doc.elementsFromPoint = (x) => [x > 10 ? liveOnly : region];
  const regions = createLensRegions<null>();
  const live = fakeSource('live');
  const pixels = fakeSource('pixels', 'pixels');
  regions.register(region, { pixels });
  regions.register(liveOnly, { live });
  const routed = createRoutedSource(regions, 'pixels', createRoutedSource(regions, 'live', null));
  const handle = routed.attach(slot, request(5, 5));
  expect(routed.status(request(20, 5))).toBe(true);
  handle.detach();
});

it.each([false, true])(
  'owns exactly one replacement handle after a synchronous detach notification (close: %s)',
  (close) => {
    const { left, slot } = page();
    const regions = createLensRegions<null>();
    const inner = fakeSource('inner');
    const fallback = fakeSource('fallback');
    const events = createEmitter();
    inner.subscribe = events.subscribe;
    inner.attach = () => ({ update() {}, detach: events.emit });
    const off = regions.register(left, { live: inner });
    const routed = createRoutedSource(regions, 'live', fallback);
    const handle = routed.attach(slot, request(20, 20));
    const unsubscribe = routed.subscribe(() => {
      if (close) handle.detach();
      else routed.remeasure();
    });
    off();
    expect(fallback.attached).toHaveLength(close ? 0 : 1);
    handle.detach();
    unsubscribe();
    expect(fallback.detached).toBe(fallback.attached.length);
  },
);

it('keeps routing later lenses after one attachment throws', () => {
  const { left, right, slot } = page();
  const regions = createLensRegions<null>();
  const broken = fakeSource('broken');
  const working = fakeSource('working');
  broken.attach = () => {
    throw new Error('attach failed');
  };
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const routed = createRoutedSource(regions, 'live', null);
  const first = routed.attach(slot, request(20, 20));
  const second = routed.attach(slot.cloneNode() as HTMLElement, {
    ...request(120, 20),
    lensId: 'b',
  });
  regions.register(left, { live: broken });
  regions.register(right, { live: working });
  expect(working.attached).toHaveLength(1);
  first.detach();
  second.detach();
});

it('releases its watches even when the last delegate throws while detaching', () => {
  const { left, slot } = page();
  const regions = createLensRegions<null>();
  const live = fakeSource('broken');
  const off = vi.fn();
  live.subscribe = () => off;
  live.attach = () => ({
    update() {},
    detach() {
      throw new Error('detach failed');
    },
  });
  regions.register(left, { live });
  const handle = createRoutedSource(regions, 'live', null).attach(slot, request(20, 20));
  expect(() => handle.detach()).toThrow('detach failed');
  expect(off).toHaveBeenCalledOnce();
});
