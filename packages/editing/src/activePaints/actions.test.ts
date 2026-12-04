import { describe, it, expect, vi } from 'vitest';
import type { ActionDeps, ImmediateInvoker } from '@weasel-js/routing';
import {
  colorFocusAction, colorResetAction, colorSwapAction, colorSwapFocusAction, colorToggleNoneAction,
} from './actions';
import { createActivePaints } from './activePaints';

const run = (action: { invoker?: unknown }, deps: Partial<ActionDeps>, params?: Record<string, unknown>) =>
  (action.invoker as ImmediateInvoker).run(deps as ActionDeps, params);

const RED = { kind: 'solid' as const, color: '#ff0000' };

describe('color actions', () => {
  it('color.reset sets the default paints, and paints the selection with them', () => {
    const activePaints = createActivePaints();
    activePaints.setFillColor('#123456');
    const paintSelection = vi.fn();
    run(colorResetAction, { activePaints, paintSelection });
    expect(paintSelection).toHaveBeenCalledExactlyOnceWith({ fill: { color: '#ffffff' }, stroke: { color: '#000000' } }, 'Reset colors');
  });

  it('color.reset takes the paints it resets to as params', () => {
    const activePaints = createActivePaints();
    run(colorResetAction, { activePaints }, { fill: RED, stroke: null });
    expect(activePaints.get()).toMatchObject({ fill: { color: '#ff0000' }, stroke: null });
  });

  it('color.swap exchanges the paints and paints the selection with both', () => {
    const activePaints = createActivePaints();
    const paintSelection = vi.fn();
    run(colorSwapAction, { activePaints, paintSelection });
    expect(paintSelection).toHaveBeenCalledExactlyOnceWith({ fill: { color: '#000000' }, stroke: { color: '#ffffff' } }, 'Swap fill and stroke');
  });

  it('color.swapFocus moves the focus and paints nothing', () => {
    const activePaints = createActivePaints();
    const paintSelection = vi.fn();
    run(colorSwapFocusAction, { activePaints, paintSelection });
    expect(activePaints.get().focused).toBe('stroke');
    expect(paintSelection).not.toHaveBeenCalled();
  });

  it('color.toggleNone toggles the focused paint by default', () => {
    const activePaints = createActivePaints({ focus: 'stroke' });
    const paintSelection = vi.fn();
    run(colorToggleNoneAction, { activePaints, paintSelection });
    expect(paintSelection).toHaveBeenCalledExactlyOnceWith({ stroke: null }, 'Set stroke');
  });

  it('color.toggleNone toggles the paint its slot param names', () => {
    const activePaints = createActivePaints({ focus: 'stroke' });
    run(colorToggleNoneAction, { activePaints }, { slot: 'fill' });
    expect(activePaints.get()).toMatchObject({ fill: null, stroke: { color: '#000000' } });
  });

  it('color.focus focuses the slot its param names', () => {
    const activePaints = createActivePaints();
    run(colorFocusAction, { activePaints }, { slot: 'stroke' });
    expect(activePaints.get().focused).toBe('stroke');
  });

  it('does nothing without active paints', () => {
    const paintSelection = vi.fn();
    for (const action of [colorResetAction, colorSwapAction, colorToggleNoneAction]) run(action, { paintSelection });
    expect(paintSelection).not.toHaveBeenCalled();
  });
});

describe('color actions without a paintSelection dep', () => {
  it('still set the active paints', () => {
    const activePaints = createActivePaints();
    run(colorSwapAction, { activePaints });
    expect(activePaints.get()).toMatchObject({ fill: { color: '#000000' }, stroke: { color: '#ffffff' } });
  });
});
