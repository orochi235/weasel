import { describe, expect, it, vi } from 'vitest';
import { createLoupeModel, type LoupeSurface } from './model';

/** A surface that answers from plain fields, so a test can move the lens,
 *  hide it, or change what a point samples to between calls. */
function stubSurface(over: Partial<LoupeSurface> = {}) {
  const changed = vi.fn();
  const surface: LoupeSurface = {
    lens: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    inLens: (p) => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100,
    covers: () => false,
    sample: () => '#112233',
    hidden: () => false,
    gone: () => false,
    changed,
    ...over,
  };
  return { surface, changed };
}

describe('loupe model: aiming', () => {
  it('takes the aim and tells the surface something changed', () => {
    const { surface, changed } = stubSurface();
    const loupe = createLoupeModel({ surface });
    loupe.aimAt({ x: 30, y: 40 });
    expect(loupe.aim).toEqual({ x: 30, y: 40 });
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('freezes while the lens covers the point, so its own edges stay reachable', () => {
    const { surface, changed } = stubSurface({ covers: (p) => p.x > 50 });
    const loupe = createLoupeModel({ surface });
    loupe.aimAt({ x: 10, y: 10 });
    loupe.aimAt({ x: 60, y: 10 });
    expect(loupe.aim).toEqual({ x: 10, y: 10 });
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('ignores an aim while the lens is hidden', () => {
    const { surface, changed } = stubSurface({ hidden: () => true });
    const loupe = createLoupeModel({ surface });
    loupe.aimAt({ x: 10, y: 10 });
    expect(loupe.aim).toEqual({ x: 0, y: 0 });
    expect(changed).not.toHaveBeenCalled();
  });

  it('disposes itself when the surface reports the lens gone', () => {
    const onDispose = vi.fn();
    const { surface } = stubSurface({ gone: () => true });
    const loupe = createLoupeModel({ surface, onDispose });
    loupe.aimAt({ x: 10, y: 10 });
    expect(onDispose).toHaveBeenCalledTimes(1);
    expect(loupe.aim).toEqual({ x: 0, y: 0 });
  });

  it('disposes itself when the lens goes while the pointer is still', () => {
    let gone = false;
    const fns = new Set<() => void>();
    const sample = vi.fn(() => '#112233');
    const onDispose = vi.fn();
    const { surface, changed } = stubSurface({
      gone: () => gone,
      sample,
      subscribeFrame: (fn) => { fns.add(fn); return () => fns.delete(fn); },
    });
    const loupe = createLoupeModel({ surface, onDispose });
    loupe.aimAt({ x: 10, y: 10 });
    gone = true;
    for (const fn of [...fns]) fn();
    expect(onDispose).toHaveBeenCalledTimes(1);
    expect(fns.size).toBe(0);
    expect(sample).not.toHaveBeenCalled();
    changed.mockClear();
    loupe.resample();
    loupe.setFactor(2);
    loupe.setMode('pixel');
    expect(loupe.pick()).toBeNull();
    expect(sample).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();
  });

  it('disposes itself on any call once the lens is gone', () => {
    for (const call of [
      (l: ReturnType<typeof createLoupeModel>) => l.resample(),
      (l: ReturnType<typeof createLoupeModel>) => l.pick(),
      (l: ReturnType<typeof createLoupeModel>) => l.setFactor(2),
      (l: ReturnType<typeof createLoupeModel>) => l.setMode('pixel'),
    ]) {
      const sample = vi.fn(() => '#112233');
      const onDispose = vi.fn();
      const { surface, changed } = stubSurface({ gone: () => true, sample });
      const loupe = createLoupeModel({ surface, onDispose });
      call(loupe);
      expect(onDispose).toHaveBeenCalledTimes(1);
      expect(sample).not.toHaveBeenCalled();
      expect(changed).not.toHaveBeenCalled();
    }
  });

  it('goes quiet after dispose', () => {
    const { surface, changed } = stubSurface();
    const loupe = createLoupeModel({ surface });
    loupe.dispose();
    loupe.aimAt({ x: 10, y: 10 });
    loupe.setFactor(4);
    expect(changed).not.toHaveBeenCalled();
    expect(loupe.pick()).toBeNull();
  });
});

describe('loupe model: factor and mode', () => {
  it('defaults to vector at 8×', () => {
    const { surface } = stubSurface();
    const loupe = createLoupeModel({ surface });
    expect(loupe.mode).toBe('vector');
    expect(loupe.factor).toBe(8);
  });

  it('clamps the factor to the declared range', () => {
    const { surface } = stubSurface();
    const loupe = createLoupeModel({ surface, minFactor: 2, maxFactor: 16 });
    loupe.setFactor(64);
    expect(loupe.factor).toBe(16);
    loupe.setFactor(1);
    expect(loupe.factor).toBe(2);
  });

  it('starts inside the declared range', () => {
    const { surface } = stubSurface();
    expect(createLoupeModel({ surface, factor: 32, maxFactor: 16 }).factor).toBe(16);
    expect(createLoupeModel({ surface, minFactor: 10 }).factor).toBe(10);
  });

  it('leaves the factor alone when no range is declared', () => {
    const { surface } = stubSurface();
    const loupe = createLoupeModel({ surface });
    loupe.setFactor(1024);
    expect(loupe.factor).toBe(1024);
  });

  it('reports a mode change once, and not when it is already there', () => {
    const { surface, changed } = stubSurface();
    const loupe = createLoupeModel({ surface });
    loupe.setMode('pixel');
    loupe.setMode('pixel');
    expect(loupe.mode).toBe('pixel');
    expect(changed).toHaveBeenCalledTimes(1);
  });
});

describe('loupe model: color', () => {
  it('reports the color under a new aim, once per change', () => {
    const onColorChange = vi.fn();
    let hex = '#ff0000';
    const { surface } = stubSurface({ sample: () => hex });
    const loupe = createLoupeModel({ surface, onColorChange });
    loupe.aimAt({ x: 1, y: 1 });
    loupe.aimAt({ x: 2, y: 2 });
    expect(onColorChange).toHaveBeenCalledTimes(1);
    hex = '#00ff00';
    loupe.aimAt({ x: 3, y: 3 });
    expect(onColorChange).toHaveBeenLastCalledWith('#00ff00');
    expect(loupe.color).toBe('#00ff00');
  });

  it('reports no color over a point where nothing is drawn, as a pick there takes none', () => {
    const onColorChange = vi.fn();
    let hex: string | null = '#abcdef';
    const { surface } = stubSurface({ sample: () => hex });
    const loupe = createLoupeModel({ surface, onColorChange });
    loupe.aimAt({ x: 1, y: 1 });
    hex = null;
    loupe.aimAt({ x: 2, y: 2 });
    expect(loupe.color).toBeNull();
    expect(loupe.pick()).toBeNull();
    expect(onColorChange.mock.calls).toEqual([['#abcdef'], [null]]);
    loupe.aimAt({ x: 3, y: 3 });
    expect(onColorChange).toHaveBeenCalledTimes(2);
  });

  it('samples a surface whose pixels land later on the frame after the aim', () => {
    const subs = new Set<() => void>();
    const frame = () => { for (const fn of [...subs]) fn(); };
    const sample = vi.fn(() => '#445566');
    const onColorChange = vi.fn();
    const { surface } = stubSurface({
      sample,
      subscribeFrame: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; },
    });
    const loupe = createLoupeModel({ surface, onColorChange });

    loupe.aimAt({ x: 5, y: 6 });
    expect(sample).not.toHaveBeenCalled();
    expect(loupe.color).toBeNull();

    frame();
    expect(sample).toHaveBeenCalledWith({ x: 5, y: 6 });
    expect(loupe.color).toBe('#445566');
    expect(onColorChange).toHaveBeenCalledWith('#445566');

    // A frame with no aim behind it reads nothing.
    frame();
    expect(sample).toHaveBeenCalledTimes(1);

    loupe.dispose();
    expect(subs.size).toBe(0);
  });
});

describe('loupe model: a surface that answers later', () => {
  it('throws rather than take a promise for a color', () => {
    const later = Promise.resolve('#112233');
    const { surface } = stubSurface({ sample: () => later as unknown as string });
    const onColorChange = vi.fn();
    const onPick = vi.fn();
    const loupe = createLoupeModel({ surface, onColorChange, onPick });
    expect(() => loupe.aimAt({ x: 1, y: 1 })).toThrow(/answers at once/);
    expect(() => loupe.pick()).toThrow(/answers at once/);
    expect(loupe.color).toBeNull();
    expect(onColorChange).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();
  });
});

describe('loupe model: resampling', () => {
  it('reads the aim again when the pixels under it change', () => {
    let hex = '#111111';
    const onColorChange = vi.fn();
    const { surface } = stubSurface({ sample: () => hex });
    const loupe = createLoupeModel({ surface, onColorChange });
    loupe.aimAt({ x: 5, y: 5 });
    hex = '#222222';
    loupe.resample();
    expect(loupe.color).toBe('#222222');
    expect(onColorChange.mock.calls).toEqual([['#111111'], ['#222222']]);
  });

  it('does nothing while the lens is hidden', () => {
    const sample = vi.fn(() => '#111111');
    const { surface } = stubSurface({ sample, hidden: () => true });
    createLoupeModel({ surface }).resample();
    expect(sample).not.toHaveBeenCalled();
  });

  it('forgets the color while hidden, and reports it again once shown', () => {
    let hidden = false;
    const onColorChange = vi.fn();
    const { surface } = stubSurface({ sample: () => '#ffffff', hidden: () => hidden });
    const loupe = createLoupeModel({ surface, onColorChange });
    loupe.aimAt({ x: 5, y: 5 });
    hidden = true;
    loupe.resample();
    expect(loupe.color).toBe(null);
    hidden = false;
    loupe.resample();
    expect(onColorChange.mock.calls).toEqual([['#ffffff'], [null], ['#ffffff']]);
  });
});

describe('loupe model: picking', () => {
  it('maps a lens point back through the magnification before sampling', () => {
    const seen: { x: number; y: number }[] = [];
    const { surface } = stubSurface({
      sample: (p) => { seen.push(p); return '#010203'; },
    });
    const loupe = createLoupeModel({ surface, factor: 4 });
    loupe.aimAt({ x: 200, y: 200 });
    seen.length = 0;
    // 20px right of the lens center at 4× is 5px right of the aim point.
    expect(loupe.pick({ x: 70, y: 50 })).toBe('#010203');
    expect(seen).toEqual([{ x: 205, y: 200 }]);
  });

  it('picks at the aim point when given none', () => {
    const seen: { x: number; y: number }[] = [];
    const { surface } = stubSurface({
      sample: (p) => { seen.push(p); return '#010203'; },
    });
    const loupe = createLoupeModel({ surface });
    loupe.aimAt({ x: 12, y: 34 });
    seen.length = 0;
    loupe.pick();
    expect(seen).toEqual([{ x: 12, y: 34 }]);
  });

  it('refuses a pick whose source point is under the lens — that is chrome, not artwork', () => {
    const onPick = vi.fn();
    const { surface } = stubSurface({ covers: (p) => p.x > 190, sample: () => '#010203' });
    const loupe = createLoupeModel({ surface, factor: 4, onPick });
    loupe.aimAt({ x: 180, y: 100 });
    // 50px right of the lens center at 4× is 12.5px right of the aim, under the lens.
    expect(loupe.pick({ x: 100, y: 50 })).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('samples and picks under the lens where the surface has the content there, and still refuses to aim there', () => {
    const onPick = vi.fn();
    const { surface } = stubSurface({ covers: () => true, samplesUnder: () => true, sample: (p) => (p.x === 50 ? '#010203' : '#040506') });
    const loupe = createLoupeModel({ surface, factor: 4, aimMode: 'glass', onPick });
    loupe.resample();
    expect(loupe.color).toBe('#010203');
    expect(loupe.pick()).toBe('#010203');
    expect(loupe.pick({ x: 90, y: 50 })).toBe('#040506');
    expect(onPick).toHaveBeenCalledTimes(2);
    expect(loupe.sourceAt({ x: 90, y: 50 })).toBeNull();
    loupe.setAimMode('follow');
    loupe.aimAt({ x: 10, y: 10 });
    expect(loupe.aim).toEqual({ x: 50, y: 50 });
  });

  it('picks nothing at a point outside the lens, rather than extrapolating what it shows', () => {
    const onPick = vi.fn();
    const sample = vi.fn(() => '#010203');
    const { surface } = stubSurface({ sample });
    const loupe = createLoupeModel({ surface, factor: 4, onPick });
    loupe.aimAt({ x: 200, y: 200 });
    sample.mockClear();
    expect(loupe.pick({ x: 300, y: 50 })).toBeNull();
    expect(sample).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('picks nothing in the corners of a round lens or on its frame, and says no source point is there', () => {
    const onPick = vi.fn();
    const { surface } = stubSurface({
      inLens: (p) => Math.hypot(p.x - 50, p.y - 50) <= 50,
      covers: (p) => p.x >= -10 && p.x <= 110 && p.y >= -10 && p.y <= 110,
    });
    const loupe = createLoupeModel({ surface, factor: 2, onPick });
    loupe.aimAt({ x: 300, y: 300 });
    for (const p of [{ x: 1, y: 1 }, { x: -5, y: 50 }]) {
      expect(loupe.pick(p)).toBeNull();
      expect(loupe.sourceAt(p)).toBeNull();
    }
    expect(onPick).not.toHaveBeenCalled();
    expect(loupe.sourceAt({ x: 60, y: 50 })).toEqual({ x: 305, y: 300 });
    expect(loupe.pick({ x: 60, y: 50 })).toBe('#112233');
  });

  it('leaves the aim and the reported color alone', () => {
    const onColorChange = vi.fn();
    const { surface } = stubSurface({ sample: (p) => (p.x === 50 ? '#aaaaaa' : '#bbbbbb') });
    const loupe = createLoupeModel({ surface, onColorChange });
    loupe.aimAt({ x: 50, y: 50 });
    onColorChange.mockClear();
    loupe.pick({ x: 10, y: 10 });
    expect(loupe.aim).toEqual({ x: 50, y: 50 });
    expect(loupe.color).toBe('#aaaaaa');
    expect(onColorChange).not.toHaveBeenCalled();
  });

  it('reports the pick to the consumer and returns it', () => {
    const onPick = vi.fn();
    const { surface } = stubSurface({ sample: () => '#c0ffee' });
    const loupe = createLoupeModel({ surface, onPick });
    expect(loupe.pick()).toBe('#c0ffee');
    expect(onPick).toHaveBeenCalledWith('#c0ffee');
  });

  it('cannot pick without a lens to map through', () => {
    const onPick = vi.fn();
    const { surface } = stubSurface({ lens: () => null });
    const loupe = createLoupeModel({ surface, onPick });
    expect(loupe.pick({ x: 10, y: 10 })).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });
});

describe('loupe model: magnification invariant', () => {
  const finitePositive = (n: number) => Number.isFinite(n) && n > 0;

  it('opens at a positive finite factor when handed 0', () => {
    const { surface } = stubSurface();
    expect(finitePositive(createLoupeModel({ surface, factor: 0 }).factor)).toBe(true);
  });

  it.each([0, -3, Number.NaN, Infinity])('keeps setFactor(%s) positive and finite', (f) => {
    const { surface } = stubSurface();
    const loupe = createLoupeModel({ surface, minFactor: 0 });
    loupe.setFactor(f);
    expect(finitePositive(loupe.factor)).toBe(true);
  });
});

describe('loupe model: factor bounds', () => {
  it.each([Number.NaN, -3, 0])('keeps setFactor(%s) inside minFactor', (f) => {
    const { surface } = stubSurface();
    const loupe = createLoupeModel({ surface, minFactor: 1, maxFactor: 64 });
    loupe.setFactor(f);
    expect(loupe.factor).toBe(1);
    expect(createLoupeModel({ surface, minFactor: 1, factor: f }).factor).toBe(1);
  });
});

describe('loupe model: teardown', () => {
  it('calls onDispose once when disposed by its owner', () => {
    const onDispose = vi.fn();
    const { surface } = stubSurface();
    const loupe = createLoupeModel({ surface, onDispose });
    loupe.dispose();
    loupe.dispose();
    expect(onDispose).toHaveBeenCalledTimes(1);
  });
});

describe('loupe model: a surface that answers later', () => {
  it('handles the promise it refuses, so its rejection is not left unhandled', () => {
    const then = vi.fn();
    const { surface } = stubSurface({ sample: () => ({ then }) as unknown as string });
    const loupe = createLoupeModel({ surface });
    expect(() => loupe.aimAt({ x: 1, y: 1 })).toThrow(TypeError);
    expect(then).toHaveBeenCalledWith(undefined, expect.any(Function));
  });
});

describe('loupe model: a lens taken away or out of sight', () => {
  it('tears down, rather than throwing, on a surface that calls back while subscribing and finds the lens gone', () => {
    const onDispose = vi.fn();
    const unsubscribe = vi.fn();
    const { surface } = stubSurface({
      gone: () => true,
      subscribeFrame: (fn) => { fn(); return unsubscribe; },
    });
    expect(() => createLoupeModel({ surface, onDispose })).not.toThrow();
    expect(onDispose).toHaveBeenCalledTimes(1);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('answers a source point for the point itself, and tears down, once the lens is gone', () => {
    const onDispose = vi.fn();
    let gone = false;
    const { surface } = stubSurface({ covers: (p) => p.x < 100, gone: () => gone });
    const loupe = createLoupeModel({ surface, onDispose });
    gone = true;
    expect(loupe.sourceAt({ x: 70, y: 50 })).toEqual({ x: 70, y: 50 });
    expect(onDispose).toHaveBeenCalledTimes(1);
  });

  it('picks nothing while the lens is hidden, as sourceAt treats it as absent', () => {
    const onPick = vi.fn();
    const sample = vi.fn(() => '#010203');
    const { surface } = stubSurface({ sample, hidden: () => true });
    const loupe = createLoupeModel({ surface, onPick });
    expect(loupe.pick({ x: 70, y: 50 })).toBeNull();
    expect(loupe.pick()).toBeNull();
    expect(sample).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('samples a pin put back out of sight on the next call that finds it in sight, on a surface without frames', () => {
    const onColorChange = vi.fn();
    let hidden = false;
    const { surface } = stubSurface({ sample: (p) => `#${String(p.x).padStart(6, '0')}`, hidden: () => hidden });
    const loupe = createLoupeModel({ surface, onColorChange });
    loupe.aimAt({ x: 10, y: 0 });
    hidden = true;
    loupe.holdPin({ x: 20, y: 0 });
    expect(loupe.color).toBe('#000010');
    hidden = false;
    loupe.aimAt({ x: 30, y: 0 });
    expect(loupe.aim).toEqual({ x: 20, y: 0 });
    expect(loupe.color).toBe('#000020');
    expect(onColorChange).toHaveBeenLastCalledWith('#000020');
  });
});

describe('loupe model: a color callback that calls back into it', () => {
  const byX = (p: { x: number }) => `#${String(p.x).padStart(6, '0')}`;

  /** Pins at 60, out of sight, from the first color reported. */
  function nestedPin(framed: boolean, block: 'hide' | 'cover' | 'none') {
    const frames = new Set<() => void>();
    let blocked = false;
    const { surface } = stubSurface({
      sample: byX,
      hidden: () => blocked && block === 'hide',
      covers: (p) => blocked && block === 'cover' && p.x === 60,
      ...(framed ? { subscribeFrame: (fn: () => void) => { frames.add(fn); return () => frames.delete(fn); } } : {}),
    });
    const colors: (string | null)[] = [];
    const loupe = createLoupeModel({
      surface,
      onColorChange: (hex) => {
        colors.push(hex);
        if (colors.length > 1) return;
        blocked = true;
        loupe.holdPin({ x: 60, y: 0 });
      },
    });
    const land = () => frames.forEach((fn) => fn());
    return { loupe, colors, land, unblock: () => { blocked = false; } };
  }

  it.each(['none', 'hide', 'cover'] as const)('still owes a pin it put back a sample on the next frame (%s)', (block) => {
    const { loupe, colors, land, unblock } = nestedPin(true, block);
    loupe.aimAt({ x: 10, y: 0 });
    land();
    expect(colors).toEqual(['#000010']);
    unblock();
    land();
    expect(colors).toEqual(['#000010', '#000060']);
  });

  it.each(['hide', 'cover'] as const)('still owes a pin it put back out of sight a sample, without frames (%s)', (block) => {
    const { loupe, colors, unblock } = nestedPin(false, block);
    loupe.aimAt({ x: 10, y: 0 });
    expect(colors).toEqual(['#000010']);
    unblock();
    loupe.setFactor(3);
    expect(colors).toEqual(['#000010', '#000060']);
  });

  it('samples a pin it put back in sight at once, without frames', () => {
    const { loupe, colors } = nestedPin(false, 'none');
    loupe.aimAt({ x: 10, y: 0 });
    expect(colors).toEqual(['#000010', '#000060']);
    expect(loupe.color).toBe('#000060');
  });

  it('picks nothing once the callback has disposed the model', () => {
    let hidden = true;
    const onPick = vi.fn();
    const sample = vi.fn(byX);
    const { surface, changed } = stubSurface({ sample, hidden: () => hidden });
    const loupe = createLoupeModel({ surface, onPick, onColorChange: () => loupe.dispose() });
    loupe.holdPin({ x: 60, y: 0 });
    changed.mockClear();
    hidden = false;
    expect(loupe.pick()).toBeNull();
    expect(sample).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('asks for no redraw from an aim whose callback disposed the model', () => {
    const { surface, changed } = stubSurface();
    const loupe = createLoupeModel({ surface, onColorChange: () => loupe.dispose() });
    loupe.aimAt({ x: 10, y: 0 });
    expect(changed).not.toHaveBeenCalled();
  });
});

describe('loupe model: switching what the aim follows', () => {
  it.each([false, true])('samples the lens center a switch to Glass aims at (framed: %s)', (framed) => {
    let land = () => {};
    const { surface } = stubSurface({
      lens: () => ({ x: 100, y: 0, width: 100, height: 100 }),
      sample: (p) => (p.x < 100 ? '#111111' : '#222222'),
      ...(framed ? { subscribeFrame: (fn: () => void) => { land = fn; return () => {}; } } : {}),
    });
    const onColorChange = vi.fn();
    const loupe = createLoupeModel({ surface, onColorChange });
    loupe.aimAt({ x: 10, y: 10 });
    land();
    expect(loupe.color).toBe('#111111');
    loupe.setAimMode('glass');
    land();
    expect(loupe.color).toBe('#222222');
    expect(onColorChange).toHaveBeenLastCalledWith('#222222');
  });
});

describe('loupe model: settling the current aim', () => {
  const byX = (p: { x: number }) => p.x < 20 ? '#111111' : '#222222';

  it('keeps the most recent sample when a sampler re-aims', () => {
    const { surface } = stubSurface({ sample: (p) => {
      if (p.x === 10) loupe.aimAt({ x: 20, y: 0 });
      return byX(p);
    } });
    const loupe = createLoupeModel({ surface });
    loupe.aimAt({ x: 10, y: 0 });
    expect(loupe.color).toBe('#222222');
  });

  it.each(['glass', 'pinned'] as const)('samples the initial and moved %s aim on landed frames', (aimMode) => {
    let x = 0;
    let land = () => {};
    const sample = vi.fn(byX);
    const { surface } = stubSurface({
      lens: () => ({ x, y: 0, width: 10, height: 10 }),
      content: { worldAt: (p) => p, pointFor: (p) => ({ x: p.x + x, y: p.y }) },
      sample,
      subscribeFrame(fn) { land = fn; fn(); return () => {}; },
    });
    const loupe = createLoupeModel({ surface, aimMode });
    expect(loupe.color).toBe('#111111');
    x = 40;
    land();
    expect(loupe.color).toBe('#222222');
    land();
    expect(sample).toHaveBeenCalledTimes(2);
  });

  it('restores a color forgotten while hidden on the next visible frame', () => {
    let hidden = false;
    let land = () => {};
    const { surface } = stubSurface({
      hidden: () => hidden,
      subscribeFrame(fn) { land = fn; return () => {}; },
    });
    const loupe = createLoupeModel({ surface });
    loupe.aimAt({ x: 20, y: 0 });
    land();
    hidden = true;
    loupe.resample();
    expect(loupe.color).toBeNull();
    hidden = false;
    land();
    expect(loupe.color).toBe('#112233');
  });

  it('settles a restored pin before mapping a source lookup', () => {
    let hidden = true;
    const { surface } = stubSurface({
      hidden: () => hidden,
      covers: (p) => p.x === 50,
      sample: byX,
    });
    const loupe = createLoupeModel({ surface, onColorChange: () => loupe.holdPin({ x: 30, y: 0 }) });
    loupe.holdPin({ x: 20, y: 0 });
    hidden = false;
    expect(loupe.sourceAt({ x: 50, y: 50 })).toEqual({ x: 30, y: 0 });
    expect(loupe.color).toBe('#222222');
  });
});
