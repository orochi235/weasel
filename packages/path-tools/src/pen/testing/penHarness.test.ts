import { describe, expect, it, vi } from 'vitest';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import { setup } from './penHarness';

vi.mock('../penPreviewLayer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../penPreviewLayer')>();
  return { ...actual, createPenPreviewLayer: vi.fn(actual.createPenPreviewLayer) };
});

const poly = (d: string) => pathFromD(d) as PolygonPath;

describe('the pen harness scene', () => {
  it('answers an area query by the curve drawn, not by the points stored', () => {
    // The curve peaks at (50, 75).
    const p = setup({ paths: { arch: poly('M 0 0 C 0 100 100 100 100 0') } });
    const under = (x: number, y: number) => p.deps.areaSelect!.hitTestArea({ x: x - 2, y: y - 2, width: 4, height: 4 });
    expect(under(50, 75)).toEqual(['arch']);
    expect(under(0, 100)).toEqual([]);
  });

  it('gives a drawn path an id no path in the scene has', () => {
    const p = setup({ paths: { o1: poly('M 0 0 L 100 0') } });
    p.click(300, 300); p.click(400, 300);
    p.enter();
    expect(p.adapter.ids).toEqual(['o2']);
    p.click(100, 0);
    expect(p.scratch.continuing?.id).toBe('o1');
  });

  it('stacks the paths it is given front to back, and one drawn later in front of them', () => {
    const p = setup({ paths: { front: poly('M 0 0 L 100 0'), back: poly('M 0 0 L 0 100') } });
    p.click(0, 0);
    expect(p.scratch.continuing?.id).toBe('front');
    p.escape();
    const path = poly('M 0 0 L 100 100');
    p.deps.insert!.commit({ x: 0, y: 0, width: 100, height: 100 }, { kind: 'path', path, closed: false });
    p.click(0, 0);
    expect(p.scratch.continuing?.id).toBe('o1');
  });
});

describe('the pen harness drag', () => {
  it('reports how far the pointer is from the press, as the dispatcher does', () => {
    const p = setup();
    const invoker = p.actionOf('pen.dragHandle').invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('pen.dragHandle is not ongoing');
    const onEnd = vi.fn();
    vi.spyOn(invoker, 'start').mockReturnValue({ onEnd });
    p.drag({ x: 10, y: 20 }, { x: 40, y: 50 });
    expect(onEnd.mock.calls[0][0].drag).toEqual({ start: { x: 10, y: 20 }, current: { x: 40, y: 50 }, delta: { x: 30, y: 30 } });
  });
});
