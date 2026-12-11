import { describe, expect, it } from 'vitest';
import type { View, ViewApi } from '@weasel-js/core';
import type { ActionDeps, InvocationCtx } from '@weasel-js/routing';
import { createMinimapPanAction } from './actions';

const MODS = { alt: false, ctrl: false, meta: false, shift: false };

describe('minimap pan', () => {
  it('centers the main view on the release point when the release lands past the last move', () => {
    let main: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const root = { get: () => main, set: (v: View) => { main = v; }, hostSize: () => ({ width: 100, height: 100 }) } as ViewApi;
    const deps = { rootView: root } as unknown as ActionDeps;
    const at = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: MODS, deps, drag: { start: { x: 0, y: 0 }, current: { x, y }, delta: { x, y } },
    });
    const inv = createMinimapPanAction().invoker;
    if (inv?.timing !== 'ongoing') throw new Error('not ongoing');
    const handle = inv.start(at(0, 0), undefined);
    handle.onMove?.(at(10, 10));
    handle.onEnd?.(at(300, 200), 'commit');
    expect(main.x + 50).toBeCloseTo(300);
    expect(main.y + 50).toBeCloseTo(200);
  });
});
