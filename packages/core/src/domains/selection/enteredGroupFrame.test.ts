import { describe, expect, it, vi } from 'vitest';
import type { PathDrawCommand } from '@weasel-js/renderer';
import type { EnteredGroupApi } from 'canvas/deps/enteredGroup';
import { CHROME_COLORS } from 'core/selection/chromeColors';
import { createEnteredGroupFrameLayer } from './enteredGroupFrame';

const DIMS = { width: 200, height: 200, dpr: 1 };
const VIEW = { x: 10, y: 20, scale: { x: 2, y: 2 } };

function entered(id: string | null): EnteredGroupApi {
  return { get: () => id as never, enter: () => {}, leave: () => {}, leaveAll: () => {}, subscribe: () => () => {} };
}

describe('createEnteredGroupFrameLayer', () => {
  it('draws nothing while no group is entered', () => {
    const layer = createEnteredGroupFrameLayer({ entered: entered(null), boundsOf: () => ({ x: 0, y: 0, width: 5, height: 5 }) });
    expect(layer.draw({}, VIEW, DIMS)).toEqual([]);
  });

  it('draws nothing when the entered group has no box', () => {
    const layer = createEnteredGroupFrameLayer({ entered: entered('g'), boundsOf: () => null });
    expect(layer.draw({}, VIEW, DIMS)).toEqual([]);
  });

  it('outlines operands even when the group has no box', () => {
    const layer = createEnteredGroupFrameLayer({
      entered: entered('g'),
      boundsOf: () => null,
      outlinesOf: () => [{ kind: 'rect', x: 10, y: 20, width: 10, height: 10 }],
    });
    expect(layer.draw({}, VIEW, DIMS)).toMatchObject([
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 20, height: 20 } },
    ]);
  });

  it('frames the entered group box with one dashed outline, in screen space', () => {
    const layer = createEnteredGroupFrameLayer({
      entered: entered('g'), boundsOf: (id) => (id === 'g' ? { x: 5, y: 5, width: 10, height: 10 } : null),
    });
    const cmds = layer.draw({}, VIEW, DIMS) as PathDrawCommand[];
    expect(layer.space).toBe('screen');
    expect(cmds).toHaveLength(1);
    expect(cmds[0]!.stroke?.dash?.length).toBeGreaterThan(0);
    expect(cmds[0]!.fill).toBeUndefined();
    expect(cmds[0]!.path).toMatchObject({ kind: 'rect', x: -10, y: -30, width: 20, height: 20 });
  });

  it('frames the box with a positive size from its on-screen top-left on a y-up view', () => {
    const layer = createEnteredGroupFrameLayer({ entered: entered('g'), boundsOf: () => ({ x: 5, y: 5, width: 10, height: 10 }) });
    const cmds = layer.draw({}, { ...VIEW, scale: { x: 2, y: -2 } }, DIMS) as PathDrawCommand[];
    expect(cmds[0]!.path).toMatchObject({ kind: 'rect', x: -10, y: 10, width: 20, height: 20 });
  });

  it('repaints when the entered group changes', () => {
    const subscribe = vi.fn(() => () => {});
    const layer = createEnteredGroupFrameLayer({
      entered: { ...entered('g'), subscribe }, boundsOf: () => null,
    });
    const repaint = () => {};
    layer.subscribe?.(repaint);
    expect(subscribe).toHaveBeenCalledWith(repaint);
  });

  it('strokes in the color it reads at paint time, and in the fallback without one', () => {
    let color = '#123456';
    const data = { chromeColor: () => color };
    const boundsOf = () => ({ x: 0, y: 0, width: 5, height: 5 });
    const layer = createEnteredGroupFrameLayer({ entered: entered('g'), boundsOf });
    const paintOf = (cmds: unknown) => (cmds as PathDrawCommand[])[0]!.stroke?.paint;
    expect(paintOf(layer.draw(data, VIEW, DIMS))).toEqual({ kind: 'solid', color: '#123456' });
    color = '#abcdef';
    expect(paintOf(layer.draw(data, VIEW, DIMS))).toEqual({ kind: 'solid', color: '#abcdef' });
    expect(paintOf(layer.draw({}, VIEW, DIMS))).toEqual({ kind: 'solid', color: CHROME_COLORS.enteredGroup.fallback });
  });

  it('stays on a group far from the origin, subtracting the view before scaling', () => {
    const far = 1e12;
    const view = { x: far, y: far, scale: { x: 1e3, y: 1e3 } };
    const box = { x: far + 0.3, y: far + 0.7, width: 1, height: 1 };
    const layer = createEnteredGroupFrameLayer({
      entered: entered('g'), boundsOf: () => box,
      outlinesOf: () => [{ kind: 'rect', ...box }],
    });
    const cmds = layer.draw({}, view, DIMS) as PathDrawCommand[];
    const at = { x: (box.x - far) * 1e3, y: (box.y - far) * 1e3 };
    expect(cmds[0]!.path).toMatchObject(at);
    expect(cmds[1]!.path).toMatchObject(at);
  });
});
