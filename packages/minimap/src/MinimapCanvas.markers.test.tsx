/** A detached minimap's markers follow their sources from the first render on, a change made while it mounts included. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { AUTO_POSE_DESCRIPTOR, createScene, isRectAim, rectAim, type AimRect, type AimSource } from '@weasel-js/core';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import type { View } from '@weasel-js/geom';
import { MinimapCanvas } from './MinimapCanvas';
import { computeFitView } from './minimapMath';
import { detachedMarkerCommands } from './markers';

const renderMock = vi.fn<(commands: DrawCommand[]) => void>();
vi.mock('@weasel-js/renderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/core')>()),
  WeaselRenderer: class {
    get dpr(): number { return globalThis.devicePixelRatio || 1; }
    render(commands: DrawCommand[]): void { renderMock(commands); }
    withImageReads<T>(paint: () => T): T { return paint(); }
    lastFrameStats() { return { retained: { composited: 0, declined: 0 } }; }
    resize(): void {}
    dispose(): void {}
  },
}));

beforeEach(() => {
  cleanup();
  renderMock.mockClear();
  Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true, writable: true });
  const fakeGl = { enable: () => {} } as unknown as WebGL2RenderingContext;
  HTMLCanvasElement.prototype.getContext = (function (this: HTMLCanvasElement, kind: string) {
    return kind === 'webgl2' ? fakeGl : null;
  }) as HTMLCanvasElement['getContext'];
});

type P = { x: number; y: number; width: number; height: number };
const ROOT: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const SIZE = { width: 100, height: 80 };
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

function otherView(start: AimRect) {
  let rect = start;
  const heard = new Set<() => void>();
  const source: AimSource = {
    aim: () => rectAim(null, rect),
    setAim: (aim) => { if (isRectAim(aim)) rect = aim.extent; for (const l of heard) l(); },
    subscribe: (l) => { heard.add(l); return () => { heard.delete(l); }; },
  };
  return { source, rect: () => rect };
}

/** The outline path the last frame drew for the marker: the last child of the root group, the markers' own group. */
function drawnMarkerPath(): unknown {
  const root = renderMock.mock.calls.at(-1)![0][0] as GroupDrawCommand;
  const markers = root.children.at(-1) as GroupDrawCommand;
  return (markers.children[0] as { path: unknown }).path;
}

describe('a detached minimap marker', () => {
  it('draws an aim a sibling moves in a layout effect while the minimap mounts', async () => {
    const scene = createScene<object, 'main', P>({ systemLayers: [{ id: 'main' }] });
    scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1000, height: 800 }, data: {} });
    const other = otherView({ x: 100, y: 100, width: 200, height: 200 });
    const moved: AimRect = { x: 600, y: 400, width: 200, height: 200 };
    const markers = [{ id: 'other', source: other.source }];
    // Its layout effect runs before the minimap's, so the notice goes out before the minimap could have subscribed.
    function Mover() {
      useLayoutEffect(() => { other.source.setAim!(rectAim(null, moved)); }, []);
      return null;
    }
    render(
      <>
        <Mover />
        <MinimapCanvas scene={scene} mainView={ROOT} mainViewDims={{ width: 400, height: 300 }} onMainViewChange={() => {}}
          width={SIZE.width} height={SIZE.height} markers={markers} />
      </>,
    );
    await act(async () => { await frame(); });

    const fit = computeFitView(scene, SIZE, 'scene', AUTO_POSE_DESCRIPTOR as never);
    const want = detachedMarkerCommands(markers, fit, { ...SIZE, dpr: 1 }, '#000')[0] as GroupDrawCommand;
    expect(other.rect()).toEqual(moved);
    expect(drawnMarkerPath()).toEqual((want.children[0] as { path: unknown }).path);
  });
});
