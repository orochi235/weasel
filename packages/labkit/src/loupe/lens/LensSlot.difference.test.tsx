import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { LensCapture, LensSource, LensSourceRequest } from '../sources/lensSource';
import { LensSlot } from './LensSlot';
import { LENS_DEFAULTS, LENS_REST_MS, type LensIds } from './lensTypes';

const painted = vi.hoisted(
  () => [] as { base: FakeBitmap; compared: FakeBitmap; open: boolean[] }[],
);
const paint = vi.hoisted(() => ({ result: 0 as number | null }));

vi.mock('./difference', () => ({
  paintDifference: (_el: HTMLCanvasElement, base: LensCapture, compared: LensCapture) => {
    const a = base.bitmap as unknown as FakeBitmap;
    const b = compared.bitmap as unknown as FakeBitmap;
    painted.push({ base: a, compared: b, open: [!a.closed, !b.closed] });
    return paint.result;
  },
}));

interface FakeBitmap {
  name: string;
  width: number;
  height: number;
  closed: boolean;
  close(): void;
}

const bitmap = (name: string): FakeBitmap => ({
  name,
  width: 4,
  height: 4,
  closed: false,
  close() {
    this.closed = true;
  },
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  painted.length = 0;
  paint.result = 0;
});

const LENS = { lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds;
const SETTINGS = {
  ...LENS_DEFAULTS,
  source: 'pixels' as const,
  compare: 'b',
  view: 'difference' as const,
};
const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
const captured = (name: string): LensCapture => ({
  bitmap: bitmap(name) as unknown as ImageBitmap,
  dpr: 1,
  box: { width: 4, height: 4 },
  at: { x: 2, y: 2 },
});

it('says so, and shows no earlier diff, when the captures could not be drawn', async () => {
  vi.stubGlobal('createImageBitmap', async (from: FakeBitmap) => bitmap(`copy of ${from.name}`));
  paint.result = null;
  const pixels: LensSource<string> = {
    kind: 'pixels',
    produces: 'pixels',
    label: () => 'Pixels',
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
    capture: async (r) => captured(r.conditions === null ? 'base' : 'compared'),
  };
  const view = render(
    <LensSlot
      lens={LENS}
      settings={SETTINGS}
      sources={{ pixels }}
      reticle={{ x: 10, y: 20 }}
      size={{ width: 40, height: 40 }}
      slotScale={{ x: 1, y: 1 }}
      describe={(c) => `vs ${c}`}
    />,
  );
  await settle();
  expect(painted).toHaveLength(1);
  expect(view.container.querySelector('canvas')?.hidden).toBe(true);
  expect(view.container.querySelector('.lk-lens-reason')).not.toBeNull();
});

it('drops a capture error once Pixels goes unavailable, rather than showing it again when Pixels returns', async () => {
  vi.stubGlobal('createImageBitmap', async (from: FakeBitmap) => bitmap(`copy of ${from.name}`));
  let status: true | string = true;
  const listeners = new Set<() => void>();
  let fail = true;
  const pixels: LensSource<string> = {
    kind: 'pixels',
    produces: 'pixels',
    label: () => 'Pixels',
    status: () => status,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    attach: () => ({ update() {}, detach() {} }),
    capture: () => (fail ? Promise.reject(new Error('capture timed out')) : new Promise(() => {})),
  };
  const view = render(
    <LensSlot
      lens={LENS}
      settings={SETTINGS}
      sources={{ pixels }}
      reticle={{ x: 10, y: 20 }}
      size={{ width: 40, height: 40 }}
      slotScale={{ x: 1, y: 1 }}
      describe={(c) => `vs ${c}`}
    />,
  );
  await settle();
  expect(view.container.textContent).toContain('capture timed out');
  fail = false;
  const tell = (next: true | string) =>
    act(() => {
      status = next;
      for (const fn of listeners) fn();
    });
  tell('browser closed');
  tell(true);
  expect(view.container.textContent).not.toContain('capture timed out');
});

it('paints Difference from its own copies, though the source closes a capture while the other is still coming', async () => {
  const copies: FakeBitmap[] = [];
  vi.stubGlobal('createImageBitmap', async (from: FakeBitmap) => {
    if (from.closed) throw new DOMException('closed', 'InvalidStateError');
    const copy = bitmap(`copy of ${from.name}`);
    copies.push(copy);
    return copy;
  });
  const base = bitmap('base');
  let answerCompared: (() => void) | undefined;
  const capture = (r: LensSourceRequest<string>): Promise<LensCapture> => {
    const got = (b: FakeBitmap) => ({
      bitmap: b as unknown as ImageBitmap,
      dpr: 1,
      box: { width: 4, height: 4 },
      at: { x: 2, y: 2 },
    });
    if (r.conditions === null) return Promise.resolve(got(base));
    return new Promise((resolve) => {
      answerCompared = () => resolve(got(bitmap('compared')));
    });
  };
  const pixels: LensSource<string> = {
    kind: 'pixels',
    produces: 'pixels',
    label: () => 'Pixels',
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
    capture,
  };
  render(
    <LensSlot
      lens={{ lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds}
      settings={{ ...LENS_DEFAULTS, source: 'pixels', compare: 'b', view: 'difference' }}
      sources={{ pixels }}
      reticle={{ x: 10, y: 20 }}
      size={{ width: 40, height: 40 }}
      slotScale={{ x: 1, y: 1 }}
      describe={(c) => `vs ${c}`}
    />,
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  // The base side's next capture lands before the compared one: the source closes what it handed out.
  base.close();
  await act(async () => {
    answerCompared?.();
    await new Promise((r) => setTimeout(r, 0));
  });
  expect(painted.map((p) => [p.base.name, p.compared.name, ...p.open])).toEqual([
    ['copy of base', 'copy of compared', true, true],
  ]);
  // Its copies are its own to close, once painted.
  expect(copies.map((c) => c.closed)).toEqual([true, true]);
});

it('closes the base capture copy when the compared capture throws before returning a promise', async () => {
  const copies: FakeBitmap[] = [];
  vi.stubGlobal('createImageBitmap', async (from: FakeBitmap) => {
    const copy = bitmap(`copy of ${from.name}`);
    copies.push(copy);
    return copy;
  });
  const pixels: LensSource<string> = {
    kind: 'pixels',
    produces: 'pixels',
    label: () => 'Pixels',
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
    capture: (r) => {
      if (r.conditions !== null) throw new Error('no comparison here');
      return Promise.resolve({
        bitmap: bitmap('base') as unknown as ImageBitmap,
        dpr: 1,
        box: { width: 4, height: 4 },
        at: { x: 2, y: 2 },
      });
    },
  };
  const view = render(
    <LensSlot
      lens={{ lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds}
      settings={{ ...LENS_DEFAULTS, source: 'pixels', compare: 'b', view: 'difference' }}
      sources={{ pixels }}
      reticle={{ x: 10, y: 20 }}
      size={{ width: 40, height: 40 }}
      slotScale={{ x: 1, y: 1 }}
      describe={(c) => `vs ${c}`}
    />,
  );
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
  expect(view.container.textContent).toContain('no comparison here');
  expect(copies.map((c) => [c.name, c.closed])).toEqual([['copy of base', true]]);
});

it('says why Difference is blank when its Pixels source answers but has no capture', () => {
  const pixels = {
    kind: 'pixels',
    produces: 'pixels',
    label: () => 'Pixels',
    status: () => true,
    subscribe: () => () => {},
    attach: () => ({ update() {}, detach() {} }),
  } as unknown as LensSource<string>;
  const view = render(
    <LensSlot
      lens={{ lensId: 'a', body: 'a:body', reticle: 'a:reticle', leader: 'a:leader' } as LensIds}
      settings={{ ...LENS_DEFAULTS, source: 'pixels', compare: 'b', view: 'difference' }}
      sources={{ pixels }}
      reticle={{ x: 10, y: 20 }}
      size={{ width: 40, height: 40 }}
      slotScale={{ x: 1, y: 1 }}
      describe={(c) => `vs ${c}`}
    />,
  );
  expect(view.container.querySelector('.lk-lens-reason')?.textContent).toBe(
    'Pixels unavailable: the source has no capture',
  );
});

it('keeps drawing Difference over a source that publishes every frame, letting a slow capture land', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('createImageBitmap', async (from: FakeBitmap) => bitmap(`copy of ${from.name}`));
  const listeners = new Set<() => void>();
  const pixels: LensSource<string> = {
    kind: 'pixels',
    produces: 'pixels',
    label: () => 'Pixels',
    status: () => true,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    attach: () => ({ update() {}, detach() {} }),
    capture: (r) =>
      new Promise((resolve) =>
        setTimeout(() => resolve(captured(r.conditions === null ? 'base' : 'compared')), 40),
      ),
  };
  try {
    render(
      <LensSlot
        lens={LENS}
        settings={SETTINGS}
        sources={{ pixels }}
        reticle={{ x: 10, y: 20 }}
        size={{ width: 40, height: 40 }}
        slotScale={{ x: 1, y: 1 }}
        describe={(c) => `vs ${c}`}
      />,
    );
    for (let t = 0; t < 3 * (LENS_REST_MS + 40); t += 16)
      await act(async () => {
        for (const fn of listeners) fn();
        await vi.advanceTimersByTimeAsync(16);
      });
  } finally {
    vi.useRealTimers();
  }
  expect(painted.length).toBeGreaterThanOrEqual(3);
});
