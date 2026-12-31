import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { createRef } from 'react';
import type { WorldPoint } from '@weasel-js/routing';
import { DevHuds } from './DevHuds';

let viewId = 'inset';
const hud: { version?: () => unknown; toWorld?: (x: number, y: number) => [number, number]; pickBest?: (w: WorldPoint) => string | null } = {};
vi.mock('../hud/PickHud', () => ({
  PickHud: (p: typeof hud) => { Object.assign(hud, p); return null; },
}));
vi.mock('../subviews/viewRegistry', () => ({
  useOptionalViewRegistry: () => ({ resolver: { at: () => ({ id: viewId }) } }),
}));
vi.mock('./worldPointAt', () => ({ worldPointAt: (_a: unknown, _t: unknown, x: number, y: number) => [x, y] }));

describe('DevHuds', () => {
  it('refreshes picks when the resolved view changes under the pointer', () => {
    const canvasApiRef: { current: { clientToWorld: () => never } | null } = { current: { clientToWorld: () => ({}) as never } };
    const pickBest = vi.fn(() => null);
    render(
      <DevHuds
        cursorCoords={false} pick modality={false}
        canvasRef={createRef()} canvasApiRef={canvasApiRef} detachedInput={undefined}
        viewRef={createRef() as never} pickEvery={() => []} pickBest={pickBest} version={() => 0}
      />,
    );
    hud.toWorld!(1, 1);
    const before = hud.version!();
    viewId = 'front';
    hud.toWorld!(1, 1);
    const after = hud.version!();
    expect(after).not.toBe(before);
    expect(hud.version!()).toBe(after);
    canvasApiRef.current = null;
    hud.pickBest!(hud.toWorld!(2, 2) as unknown as WorldPoint);
    expect(pickBest).toHaveBeenLastCalledWith(expect.anything(), null);
  });
});
