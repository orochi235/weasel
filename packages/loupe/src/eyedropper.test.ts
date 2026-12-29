import { describe, expect, it, vi } from 'vitest';
import { createEyedropperModel } from './eyedropper';
import { createLoupeModel, type LoupeSurface } from './model';

const at = (x: number, y: number) => ({ x, y });
const red = () => '#ff0000';

function surface(sample: (p: { x: number; y: number }) => string | null): LoupeSurface {
  return {
    lens: () => ({ x: 0, y: 0, width: 100, height: 100 }),
    inLens: (p) => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100,
    covers: () => false,
    sample,
    hidden: () => false,
    gone: () => false,
    changed: () => undefined,
  };
}

describe('eyedropper model', () => {
  it('hover samples the point and reports a change once', () => {
    const onColorChange = vi.fn();
    const drop = createEyedropperModel({ sample: red, onColorChange });
    drop.hover(at(1, 2));
    drop.hover(at(3, 4));
    expect(drop.color).toBe('#ff0000');
    expect(onColorChange).toHaveBeenCalledTimes(1);
    drop.leave();
    expect(drop.color).toBeNull();
    expect(onColorChange).toHaveBeenLastCalledWith(null);
  });

  it('hover aims a loupe on the same surface, whose readout is the color a click takes', () => {
    const sample = (p: { x: number; y: number }) => (p.x < 50 ? '#111111' : '#222222');
    const loupe = createLoupeModel({ surface: surface(sample) });
    const onPick = vi.fn();
    const drop = createEyedropperModel({ sample, loupe, onPick });
    drop.hover(at(70, 10));
    expect(loupe.aim).toEqual(at(70, 10));
    expect(loupe.color).toBe(drop.color);
    expect(drop.pick(at(70, 10))).toBe(loupe.color);
    expect(onPick).toHaveBeenCalledWith('#222222');
  });

  it('pick reports a color and nothing where nothing is drawn', () => {
    const onPick = vi.fn();
    const drop = createEyedropperModel({ sample: (p) => (p.x > 0 ? '#abcdef' : null), onPick });
    expect(drop.pick(at(0, 0))).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
    expect(drop.pick(at(5, 0))).toBe('#abcdef');
    expect(onPick).toHaveBeenCalledWith('#abcdef');
  });

  it('takes an async sampler, and drops a hover a later one overtook', async () => {
    const pending: Array<(hex: string) => void> = [];
    const sample = () => new Promise<string>((resolve) => pending.push(resolve));
    const onPick = vi.fn();
    const drop = createEyedropperModel({ sample, onPick });
    drop.hover(at(1, 1));
    drop.hover(at(2, 2));
    pending[1]('#000002');
    pending[0]('#000001');
    await Promise.resolve();
    await Promise.resolve();
    expect(drop.color).toBe('#000002');

    const picked = drop.pick(at(3, 3));
    pending[2]('#000003');
    await expect(picked).resolves.toBe('#000003');
    expect(onPick).toHaveBeenCalledWith('#000003');
  });

  it('settles on nothing when the latest hover\'s read fails', async () => {
    const answers: Array<{ resolve: (hex: string) => void; reject: (e: Error) => void }> = [];
    const sample = () => new Promise<string>((resolve, reject) => answers.push({ resolve, reject }));
    const onColorChange = vi.fn();
    const drop = createEyedropperModel({ sample, onColorChange });
    drop.hover(at(1, 1));
    answers[0].resolve('#ff0000');
    await Promise.resolve();
    await Promise.resolve();
    expect(drop.color).toBe('#ff0000');
    drop.hover(at(2, 2));
    answers[1].reject(new Error('device lost'));
    await Promise.resolve();
    await Promise.resolve();
    expect(drop.color).toBeNull();
    expect(onColorChange).toHaveBeenLastCalledWith(null);
  });

  it('does nothing once disposed', () => {
    const onPick = vi.fn();
    const drop = createEyedropperModel({ sample: red, onPick });
    drop.dispose();
    drop.hover(at(1, 1));
    expect(drop.pick(at(1, 1))).toBeNull();
    expect(drop.color).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('settles on nothing, and still throws, when a hover\'s read throws at once', () => {
    let fail = false;
    const onColorChange = vi.fn();
    const drop = createEyedropperModel({
      sample: () => { if (fail) throw new Error('read failed'); return '#ff0000'; },
      onColorChange,
    });
    drop.hover(at(1, 1));
    fail = true;
    expect(() => drop.hover(at(2, 2))).toThrow('read failed');
    expect(drop.color).toBeNull();
    expect(onColorChange).toHaveBeenLastCalledWith(null);
  });

  it('reads a stationary lens through to what it magnifies, and nothing where that is under the lens itself', () => {
    const sample = (p: { x: number; y: number }) => `#${String(Math.round(p.x)).padStart(6, '0')}`;
    const loupe = createLoupeModel({
      factor: 2,
      surface: {
        ...surface(sample),
        lens: () => ({ x: 100, y: 0, width: 100, height: 100 }),
        inLens: (p) => p.x >= 100 && p.x <= 200,
        covers: (p) => p.x >= 100 && p.x <= 200,
      },
    });
    loupe.aimAt(at(40, 50));
    const onPick = vi.fn();
    const drop = createEyedropperModel({ sample, loupe, onPick });
    drop.hover(at(170, 50));
    expect(drop.color).toBe('#000050');
    expect(drop.pick(at(170, 50))).toBe('#000050');
    expect(onPick).toHaveBeenLastCalledWith('#000050');
    expect(loupe.sourceAt(at(30, 50))).toEqual(at(30, 50));
    loupe.aimAt(at(95, 50));
    drop.hover(at(190, 50));
    expect(drop.color).toBeNull();
    expect(drop.pick(at(190, 50))).toBeNull();
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  describe('called back during a hover', () => {
    const byX = (p: { x: number }) => `#${String(p.x).padStart(6, '0')}`;

    /** A dropper whose loupe's first color, or whose own first sample, runs `back`. */
    function dropper(where: 'loupe' | 'sample', back: (drop: ReturnType<typeof createEyedropperModel>) => void) {
      let ran = false;
      const once = () => { if (!ran) { ran = true; back(drop); } };
      const onColorChange = vi.fn();
      const loupe = createLoupeModel({ surface: surface(byX), onColorChange: () => { if (where === 'loupe') once(); } });
      const drop = createEyedropperModel({
        loupe, onColorChange,
        sample: (p) => { if (where === 'sample') once(); return byX(p); },
      });
      return { drop, onColorChange };
    }

    it.each(['loupe', 'sample'] as const)('stays cleared by a leave from the %s', (where) => {
      const { drop, onColorChange } = dropper(where, (d) => d.leave());
      drop.hover(at(1, 0));
      expect(drop.color).toBeNull();
      expect(onColorChange).not.toHaveBeenCalled();
    });

    it.each(['loupe', 'sample'] as const)('keeps the color of a later hover from the %s', (where) => {
      const { drop, onColorChange } = dropper(where, (d) => d.hover(at(2, 0)));
      drop.hover(at(1, 0));
      expect(drop.color).toBe('#000002');
      expect(onColorChange).toHaveBeenCalledTimes(1);
    });

    it.each(['loupe', 'sample'] as const)('reports nothing once disposed from the %s', (where) => {
      const { drop, onColorChange } = dropper(where, (d) => d.dispose());
      drop.hover(at(1, 0));
      expect(drop.color).toBeNull();
      expect(onColorChange).not.toHaveBeenCalled();
    });
  });
});

it.each(['hover', 'pick'] as const)('does not start a %s read after the loupe lookup disposes the eyedropper', (operation) => {
  let gone = false;
  const loupe = createLoupeModel({
    surface: { ...surface(red), gone: () => gone },
    onDispose: () => drop.dispose(),
  });
  const sample = vi.fn(red);
  const drop = createEyedropperModel({
    loupe: { ...loupe, sourceAt(p) { gone = true; return loupe.sourceAt(p); } },
    sample,
  });
  drop[operation](at(50, 50));
  expect(sample).not.toHaveBeenCalled();
});

it('reads through a stationary lens using its own sampler for covered artwork', () => {
  const onLoupePick = vi.fn();
  const onPick = vi.fn();
  const loupe = createLoupeModel({
    surface: { ...surface(red), covers: () => true, samplesUnder: () => true },
    onPick: onLoupePick,
  });
  const sample = vi.fn(() => '#112233');
  const drop = createEyedropperModel({ loupe, sample, onPick });
  drop.hover(at(50, 50));
  expect(drop.color).toBe('#ff0000');
  expect(drop.pick(at(50, 50))).toBe('#ff0000');
  expect(onPick).toHaveBeenCalledWith('#ff0000');
  expect(onLoupePick).not.toHaveBeenCalled();
  expect(sample).not.toHaveBeenCalled();
});
