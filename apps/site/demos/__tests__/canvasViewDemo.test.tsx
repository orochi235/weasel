import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, cleanup, createEvent, fireEvent, render } from '@testing-library/react';
import { CanvasViewDemo, insetBox, makeRandomScene, OVERVIEW, OVERVIEW_SIZE, pipView, PIP } from '../CanvasViewDemo';

describe('CanvasViewDemo PiP', () => {
  it('lenses a slice of the world that holds scene content', () => {
    // The scene is randomly placed on every mount, so this asserts over many
    // draws: a PiP aimed at a fixed world rect is empty about half the time,
    // which reads as a broken view rather than an empty one.
    for (let trial = 0; trial < 200; trial++) {
      const items = makeRandomScene();
      const view = pipView(items);
      const r = {
        x0: view.x, y0: view.y,
        x1: view.x + PIP.width / PIP.scale,
        y1: view.y + PIP.height / PIP.scale,
      };
      const visible = items.filter(
        (n) =>
          n.pose.x < r.x1 && n.pose.x + n.pose.width > r.x0 &&
          n.pose.y < r.y1 && n.pose.y + n.pose.height > r.y0,
      );
      expect(visible.length, `trial ${trial}: PiP world rect ${JSON.stringify(r)} is empty`)
        .toBeGreaterThan(0);
    }
  });

  it('lenses a 150x100 world slice', () => {
    const { scale } = pipView(makeRandomScene());
    expect(PIP.width / scale.x).toBeCloseTo(150);
    expect(PIP.height / scale.y).toBeCloseTo(100);
  });
});

describe('insetBox', () => {
  it('keeps an inset and one nested in it on a stage smaller than the inset', () => {
    const stage = { width: 120, height: 120 };
    const pip = insetBox(stage, PIP, PIP.margin, { bottom: true });
    expect(pip).toEqual({ x: 8, y: 8, width: 104, height: 104 });
    const zoom = insetBox(pip, { width: 80, height: 60 }, 6, { right: true });
    expect(zoom.x + zoom.width).toBeLessThanOrEqual(pip.width);
    expect(zoom.x).toBeGreaterThanOrEqual(0);
  });
});

describe('CanvasViewDemo routing', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  function moveTo(el: Element, clientX: number, clientY: number) {
    const move = createEvent.pointerMove(el, { pointerId: 1 });
    Object.defineProperty(move, 'clientX', { value: clientX });
    Object.defineProperty(move, 'clientY', { value: clientY });
    act(() => { fireEvent(el, move); });
  }

  it('routes a pointer over the PiP to the PiP, and over the paint-only overview to the canvas', () => {
    // jsdom lays nothing out, and the canvas fills its stage: give it the stage's 600x400 at the client origin.
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ x: 0, y: 0, left: 0, top: 0, right: 600, bottom: 400, width: 600, height: 400, toJSON() {} }) as DOMRect,
    );
    const { container } = render(<CanvasViewDemo />);
    const canvas = container.querySelector('canvas')!;
    moveTo(canvas, PIP.margin + 10, 400 - PIP.margin - 10);
    expect(container.textContent).toMatch(/pip → /);
    moveTo(canvas, 600 - 100, 50);
    expect(container.textContent).toMatch(/canvas → \(500, 50\)/);
  });

  it('fits every randomly placed node inside the overview', () => {
    const right = OVERVIEW.x + OVERVIEW_SIZE.width / OVERVIEW.scale.x;
    const bottom = OVERVIEW.y + OVERVIEW_SIZE.height / OVERVIEW.scale.y;
    for (let run = 0; run < 20; run++) {
      for (const { pose } of makeRandomScene()) {
        expect(pose.x).toBeGreaterThanOrEqual(OVERVIEW.x);
        expect(pose.y).toBeGreaterThanOrEqual(OVERVIEW.y);
        expect(pose.x + pose.width).toBeLessThanOrEqual(right);
        expect(pose.y + pose.height).toBeLessThanOrEqual(bottom);
      }
    }
  });
});
