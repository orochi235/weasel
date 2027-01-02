/**
 * The minimap draws every layer flat, at its world pose: a parallax plane
 * placed from the fit camera would land somewhere the fit never framed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { createScene } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { MinimapCanvas } from './MinimapCanvas';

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
  renderMock.mockClear();
  const fakeGl = { enable: () => {} } as unknown as WebGL2RenderingContext;
  HTMLCanvasElement.prototype.getContext = ((kind: string) => (kind === 'webgl2' ? fakeGl : null)) as HTMLCanvasElement['getContext'];
});

/** Every group in `cmds` that moves what it holds. */
function transformedGroups(cmds: readonly DrawCommand[]): number {
  return cmds.reduce((n, c) => (c.kind === 'group' ? n + (c.transform ? 1 : 0) + transformedGroups(c.children) : n), 0);
}

describe('<MinimapCanvas> and parallax layers', () => {
  it('draws a parallax layer at its world pose, through the fit camera alone', () => {
    type P = { x: number; y: number; width: number; height: number };
    const scene = createScene<unknown, 'far', P>({ systemLayers: [{ id: 'far', parallax: { pan: 0 } }] });
    scene.add({ kind: 'mark', data: {}, layer: 'far', pose: { x: 1000, y: 1000, width: 10, height: 10 } });
    render(
      <MinimapCanvas
        scene={scene} mainView={{ x: 0, y: 0, scale: { x: 1, y: 1 } }} mainViewDims={{ width: 400, height: 300 }}
        onMainViewChange={() => {}} width={100} height={100} zoom={false}
      />,
    );
    const frame = renderMock.mock.calls.at(-1)?.[0] ?? [];
    expect(frame.length).toBeGreaterThan(0);
    expect(transformedGroups(frame)).toBe(1);
  });
});
