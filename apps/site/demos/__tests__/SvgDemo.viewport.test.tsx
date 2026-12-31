import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CanvasSize } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { parseSvg } from '@weasel-js/svg';

let canvas: { view?: View; onResize?: (size: CanvasSize) => void } | null = null;
vi.mock('@weasel-js/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/core')>()),
  SceneCanvas: (props: NonNullable<typeof canvas>) => { canvas = props; return null; },
}));

const { SvgDemo, sourceViewport } = await import('../SvgDemo');

const NS = 'xmlns="http://www.w3.org/2000/svg"';
/** The fill every source here paints with, so the output is known to be the source's. */
const MARK = '#123456';
const output = () => document.querySelector('pre')?.textContent ?? '';

async function load(svg: string) {
  render(<SvgDemo />);
  fireEvent.change(screen.getByLabelText('SVG source'), { target: { value: svg } });
  await waitFor(() => expect(output()).toContain(MARK), { timeout: 10_000 });
  return parseSvg(output());
}

describe('SvgDemo viewport', () => {
  it('opens a preset at scale 1, and fits the stage as it is resized', () => {
    render(<SvgDemo />);
    expect(canvas!.view).toEqual({ x: 0, y: 0, scale: { x: 1, y: 1 } });
    act(() => { canvas!.onResize!({ width: 840, height: 640 }); });
    expect(canvas!.view).toEqual({ x: 0, y: 0, scale: { x: 2, y: 2 } });
  });

  it('frames and exports an offset viewBox', async () => {
    const out = await load(`<svg ${NS} viewBox="1000 1000 100 100"><rect x="1010" y="1010" width="20" height="20" fill="#123456"/></svg>`);
    expect(out.viewBox).toEqual({ x: 1000, y: 1000, width: 100, height: 100 });
    expect(out.width).toBeUndefined();
    const v = canvas!.view!;
    expect(v.scale.x).toBeCloseTo(3.2);
    // The viewBox's center sits at the stage's center.
    expect((1050 - v.x) * v.scale.x).toBeCloseTo(210);
    expect((1050 - v.y) * v.scale.y).toBeCloseTo(160);
  });

  it('keeps a viewBox and the root size it was given', async () => {
    const out = await load(`<svg ${NS} width="100" height="50" viewBox="0 0 100 50"><rect width="10" height="10" fill="#123456"/></svg>`);
    expect([out.viewBox, out.width, out.height]).toEqual([{ x: 0, y: 0, width: 100, height: 50 }, 100, 50]);
  });

  it('takes the viewport of a root sized without a viewBox from its width and height', async () => {
    const svg = `<svg ${NS} width="800" height="600"><rect x="600" y="400" width="40" height="40" fill="#123456"/></svg>`;
    expect(sourceViewport(parseSvg(svg))).toEqual({ x: 0, y: 0, width: 800, height: 600 });
    const out = await load(svg);
    expect([out.viewBox, out.width, out.height]).toEqual([{ x: 0, y: 0, width: 800, height: 600 }, 800, 600]);
    expect(canvas!.view!.scale.x).toBeCloseTo(420 / 800);
  });

  it('keeps a node the source locked locked through the round trip', async () => {
    const out = await load(
      `<svg ${NS} xmlns:wzs="urn:weasel-js:scene" viewBox="0 0 420 320"><rect x="10" y="10" width="40" height="40" fill="#123456" wzs:locked="true"/></svg>`,
    );
    expect(output()).toContain('wzs:locked="true"');
    expect(out.error).toBeUndefined();
  });
});
