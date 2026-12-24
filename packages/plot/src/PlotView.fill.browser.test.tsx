/**
 * A PlotView given no size fills its parent and lays its chart out at the measured size, again on each resize, with
 * the edits made before a resize kept and undoable after it.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { registerCanvasFont } from '@weasel-js/font';
import { createPlotScene, PlotView, plotRootOf, plotRootsIn, replacePlotData, type PlotScene } from '@weasel-js/plot';
import type { XyChartData } from './xychart/types';

registerCanvasFont('sans-serif');

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  root?.unmount();
  host?.remove();
  root = null;
  host = null;
});

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const frames = async (n: number) => { for (let i = 0; i < n; i++) await frame(); };

const DATA: XyChartData = {
  kind: 'xychart',
  x: { kind: 'band', categories: ['a', 'b', 'c'] },
  y: { min: 0, max: 100 },
  series: [{ kind: 'bar', values: [20, 50, 80] }],
};

const rootNode = (scene: PlotScene) => scene.get(plotRootsIn(scene)[0]!)!;
const barWidth = (scene: PlotScene) => scene.get(`${plotRootsIn(scene)[0]!}/bar:0:1` as never)!.pose.width;

async function mount(scene: PlotScene): Promise<void> {
  host = document.createElement('div');
  host.style.width = '480px';
  host.style.height = '320px';
  document.body.appendChild(host);
  root = createRoot(host);
  flushSync(() => root!.render(createElement(PlotView, { scene })));
  await frames(3);
}

describe('PlotView filling its parent', () => {
  it('lays the chart out at its parent\'s size, and again when the parent resizes', async () => {
    const scene = createPlotScene(DATA);
    await mount(scene);
    expect(rootNode(scene).pose).toMatchObject({ width: 480, height: 320 });
    expect(host!.querySelector('canvas')!.getBoundingClientRect().width).toBe(480);
    const narrow = barWidth(scene);

    const edited = { ...DATA, series: [{ kind: 'bar' as const, values: [20, 70, 80] }] };
    replacePlotData(scene, plotRootsIn(scene)[0]!, edited, { label: 'Edit value' });
    host!.style.width = '720px';
    await frames(4);
    expect(rootNode(scene).pose).toMatchObject({ width: 720, height: 320 });
    expect(barWidth(scene)).toBeGreaterThan(narrow);
    expect(plotRootOf(rootNode(scene))!.data).toEqual(edited);

    scene.history.undo();
    await frames(2);
    expect(plotRootOf(rootNode(scene))!.data).toEqual(DATA);
    expect(rootNode(scene).pose).toMatchObject({ width: 720, height: 320 });
    expect(barWidth(scene)).toBeGreaterThan(narrow);
  });

  it('draws a data chart once it is measured, at the measured size', async () => {
    host = document.createElement('div');
    host.style.width = '400px';
    host.style.height = '250px';
    document.body.appendChild(host);
    root = createRoot(host);
    flushSync(() => root!.render(createElement(PlotView, { data: DATA })));
    await frames(3);
    const canvas = host.querySelector('canvas')!.getBoundingClientRect();
    expect([canvas.width, canvas.height]).toEqual([400, 250]);
  });
});
