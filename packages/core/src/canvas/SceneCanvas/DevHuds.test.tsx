import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { createRef } from 'react';
import type { WorldPoint } from '@weasel-js/routing';
import { DevHuds } from './DevHuds';

const hud: { toWorld?: (x: number, y: number) => [number, number]; pickBest?: (w: WorldPoint) => string | null } = {};
vi.mock('../PickHud', () => ({
  PickHud: (p: typeof hud) => { Object.assign(hud, p); return null; },
}));
vi.mock('../viewRegistry', () => ({
  useOptionalViewRegistry: () => ({ resolver: { at: () => ({ id: 'inset' }) } }),
}));
vi.mock('./worldPointAt', () => ({ worldPointAt: (_a: unknown, _t: unknown, x: number, y: number) => [x, y] }));

describe('DevHuds', () => {
  it('picks in the surface view after a point converted with no canvas api', () => {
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
    canvasApiRef.current = null;
    hud.pickBest!(hud.toWorld!(2, 2) as unknown as WorldPoint);
    expect(pickBest).toHaveBeenLastCalledWith(expect.anything(), null);
  });
});
