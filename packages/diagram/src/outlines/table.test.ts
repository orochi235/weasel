import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { boundsOfPath, rectPath } from '@weasel-js/core';
import { boxForContent, contentBox, outlineDetail, outlinePath, type Bounds } from '../outline';
import { onOutlinesChange, outlineFromD, outlineRegistry, registerOutline, turnedOutline } from './table';

const BOX: Bounds = { x: 10, y: 20, width: 100, height: 40 };

afterEach(() => vi.restoreAllMocks());

describe('registerOutline', () => {
  const def = (w: number) => ({ path: (b: Bounds) => rectPath(b.x, b.y, w, b.height) });

  it('reflects every name, reporting the built-in a registration shadows', () => {
    expect(outlineRegistry.entries().find((e) => e.key === 'rect')?.source).toBe('kit');
    const off = registerOutline('rect', def(5));
    try {
      const entry = outlineRegistry.entries().find((e) => e.key === 'rect')!;
      expect(entry.source).toBeUndefined();
      expect(entry.shadowed.map((s) => s.source)).toEqual(['kit']);
    } finally {
      off();
    }
  });

  it('a disposer run twice leaves a later registration of the same name alone', () => {
    const first = registerOutline('test:twice', def(1));
    first();
    const second = registerOutline('test:twice', def(2));
    first();
    expect(outlinePath('test:twice', BOX)).toEqual(rectPath(10, 20, 2, 40));
    second();
  });

  it('a disposer takes out its own registration of a definition registered twice', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    const shared = def(3);
    const first = registerOutline('test:shared', shared);
    const between = registerOutline('test:shared', def(4));
    const second = registerOutline('test:shared', shared);
    first();
    first();
    expect(outlinePath('test:shared', BOX)).toEqual(rectPath(10, 20, 3, 40));
    second();
    between();
    expect(warn).toHaveBeenCalledOnce();
  });

  it('resolves a registered name through outlinePath, contentBox, and boxForContent', () => {
    const dispose = registerOutline('test:inset', {
      path: (b) => rectPath(b.x, b.y, b.width, b.height),
      content: (b) => ({ x: b.x + 5, y: b.y + 5, width: b.width - 10, height: b.height - 10 }),
      boxForContent: (c) => ({ width: c.width + 10, height: c.height + 10 }),
    });
    expect(outlinePath('test:inset', BOX)).toEqual(rectPath(10, 20, 100, 40));
    expect(contentBox('test:inset', BOX)).toEqual({ x: 15, y: 25, width: 90, height: 30 });
    expect(boxForContent('test:inset', { width: 20, height: 10 })).toEqual({ width: 30, height: 20 });
    dispose();
  });

  it('defaults content to the bounds and boxForContent to the content size', () => {
    const dispose = registerOutline('test:bare', { path: (b) => rectPath(b.x, b.y, b.width, b.height) });
    expect(contentBox('test:bare', BOX)).toEqual(BOX);
    expect(boxForContent('test:bare', { width: 7, height: 3 })).toEqual({ width: 7, height: 3 });
    dispose();
  });

  it('restores the definition it shadowed when disposed', () => {
    const before = outlinePath('diamond', BOX);
    const dispose = registerOutline('diamond', { path: (b) => rectPath(b.x, b.y, b.width, b.height) });
    expect(outlinePath('diamond', BOX)).toEqual(rectPath(10, 20, 100, 40));
    dispose();
    expect(outlinePath('diamond', BOX)).toEqual(before);
  });
});

describe('onOutlinesChange', () => {
  it('keeps calling a listener subscribed twice after one of its subscriptions ends', () => {
    const fn = vi.fn();
    const first = onOutlinesChange(fn);
    const second = onOutlinesChange(fn);
    onTestFinished(second);
    first();
    registerOutline('test:watched', { path: (b) => rectPath(b.x, b.y, b.width, b.height) })();
    expect(fn).toHaveBeenCalled();
  });
});

describe('an unregistered name', () => {
  it('paints as a rect and warns once per name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(outlinePath('test:nowhere', BOX)).toEqual(rectPath(10, 20, 100, 40));
    expect(contentBox('test:nowhere', BOX)).toEqual(BOX);
    outlinePath('test:nowhere', BOX);
    expect(warn).toHaveBeenCalledTimes(1);
    outlinePath('test:elsewhere', BOX);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('paints as whatever rect resolves to, a registered rect included', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const dispose = registerOutline('rect', { path: (b) => rectPath(b.x, b.y, 5, 5) });
    try {
      expect(outlinePath('test:shadowed-fallback', BOX)).toEqual(rectPath(10, 20, 5, 5));
    } finally {
      dispose();
    }
  });

  it('keeps a bounded memory of the names it warned about', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    outlinePath('test:forgotten', BOX);
    for (let i = 0; i < 300; i++) outlinePath(`test:many-${i}`, BOX);
    warn.mockClear();
    outlinePath('test:forgotten', BOX);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('a turned name', () => {
  const def = { path: (b: Bounds) => rectPath(b.x, b.y, b.width, b.height) };

  it('turns whatever its base resolves to, a registration shadowing it included', () => {
    const dispose = registerOutline('trapezoid', { path: (b) => rectPath(b.x, b.y, b.width / 2, b.height) });
    onTestFinished(dispose);
    expect(boundsOfPath(outlinePath(turnedOutline('trapezoid'), BOX))).toMatchObject({ x: 10, y: 20, width: 100, height: 20 });
  });

  it('paints as the registered rect, unturned, when its base is unregistered', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(registerOutline('rect', { path: (b) => rectPath(b.x, b.y, b.width / 2, b.height) }));
    expect(outlinePath(turnedOutline('test:unturned'), BOX)).toEqual(rectPath(10, 20, 50, 40));
    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("'test:unturned'"));
  });

  it('cannot be registered over', () => {
    expect(() => registerOutline(turnedOutline('trapezoid'), def)).toThrow(/reserved/);
  });
});

describe('outlineDetail', () => {
  it('is null for an outline with no detail, and for a custom path', () => {
    expect(outlineDetail('rect', BOX)).toBeNull();
    expect(outlineDetail(rectPath(0, 0, 1, 1), BOX)).toBeNull();
  });

  it('builds a registered detail in the bounds', () => {
    const dispose = registerOutline('test:detail', {
      path: (b) => rectPath(b.x, b.y, b.width, b.height),
      detail: (b) => rectPath(b.x + 1, b.y + 1, 2, 2),
    });
    expect(outlineDetail('test:detail', BOX)).toEqual(rectPath(11, 21, 2, 2));
    expect(outlineDetail('test:detail', { ...BOX, width: 0 })).toBeNull();
    dispose();
  });
});

describe('outlineFromD', () => {
  const def = outlineFromD('M0.5 0 L1 1 L0 1 Z', {
    detail: 'M0 0.5 L1 0.5',
    content: { x: 0.25, y: 0.5, width: 0.5, height: 0.5 },
  });

  it('stretches unit-square path data over the bounds', () => {
    const b = boundsOfPath(def.path(BOX));
    expect(b).toMatchObject({ x: 10, y: 20, width: 100, height: 40 });
    const d = boundsOfPath(def.detail!(BOX));
    expect(d.y).toBeCloseTo(40);
    expect(d.width).toBeCloseTo(100);
  });

  it('maps its unit content box into the bounds, and inverts it', () => {
    expect(def.content!(BOX)).toEqual({ x: 35, y: 40, width: 50, height: 20 });
    expect(def.boxForContent!({ width: 50, height: 20 })).toEqual({ width: 100, height: 40 });
  });

  it('defaults content to the whole bounds', () => {
    const plain = outlineFromD('M0 0 L1 0 L1 1 Z');
    expect(plain.content!(BOX)).toEqual(BOX);
    expect(plain.detail).toBeUndefined();
  });

  it('throws on path data that does not parse or draws nothing', () => {
    expect(() => outlineFromD('0 0 L1 0 L1 1Z')).toThrow(/outlineFromD: path data "0 0 L1 0 L1 1Z"/);
    expect(() => outlineFromD('M0 0 L1')).toThrow(/does not parse/);
    expect(() => outlineFromD('')).toThrow(/draws nothing/);
    expect(() => outlineFromD('M0 0 L1 1 Z', { detail: 'M0 0 Q1' })).toThrow(/detail/);
  });

  it('throws on a content box with no area', () => {
    expect(() => outlineFromD('M0 0 L1 1 Z', { content: { x: 0, y: 0, width: 0, height: 1 } })).toThrow(RangeError);
    expect(() => outlineFromD('M0 0 L1 1 Z', { content: { x: 0, y: 0, width: 1, height: Number.NaN } })).toThrow(RangeError);
  });
});
