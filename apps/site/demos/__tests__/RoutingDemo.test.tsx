import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import s from '../RoutingDemo.module.css';

const canceled = vi.hoisted(() => [] as number[]);
vi.mock('@weasel-js/routing', async (importOriginal) => {
  const routing = await importOriginal<typeof import('@weasel-js/routing')>();
  return {
    ...routing,
    startThresholdDrag: (...[e, opts]: Parameters<typeof routing.startThresholdDrag>) =>
      routing.startThresholdDrag(e, { ...opts, onCancel: () => { canceled.push(e.pointerId); opts.onCancel?.(); } }),
  };
});

const { RoutingDemo } = await import('../RoutingDemo');

afterEach(() => {
  cleanup();
  canceled.length = 0;
});

// jsdom's rects are all zeros and the board starts unpanned, so client coords are world coords.
function pointer(target: EventTarget, type: string, x: number, y: number, init: PointerEventInit = {}): void {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1, ...init }));
}

function click(target: EventTarget, x: number, y: number): void {
  pointer(target, 'pointerdown', x, y);
  pointer(target, 'pointerup', x, y, { buttons: 0 });
}

const boxes = (container: HTMLElement) => [...container.querySelectorAll('svg > g > g')];
const rectOf = (container: HTMLElement, i: number) => boxes(container)[i]!.querySelector('rect')!;
const isSelected = (container: HTMLElement, i: number) => boxes(container)[i]!.classList.contains(s.selected!);

describe('RoutingDemo', () => {
  it('leaves a dragged box where the pointer let go, past the last move sample', () => {
    const { container } = render(<RoutingDemo />);
    const svg = container.querySelector('svg')!;
    act(() => {
      pointer(svg, 'pointerdown', 60, 70);
      pointer(svg, 'pointermove', 75, 80);
      pointer(svg, 'pointermove', 90, 90);
      pointer(svg, 'pointerup', 120, 110, { buttons: 0 });
    });
    expect(rectOf(container, 0).getAttribute('x')).toBe('100');
    expect(rectOf(container, 0).getAttribute('y')).toBe('90');
  });

  it('moves a box released past the drag threshold with no move sample before the release', () => {
    const { container } = render(<RoutingDemo />);
    const svg = container.querySelector('svg')!;
    act(() => {
      pointer(svg, 'pointerdown', 60, 70);
      pointer(svg, 'pointerup', 120, 110, { buttons: 0 });
    });
    expect(rectOf(container, 0).getAttribute('x')).toBe('100');
    expect(rectOf(container, 0).getAttribute('y')).toBe('90');
  });

  it('recolors the selected box a click pressed, though it is released just outside it', () => {
    const { container } = render(<RoutingDemo />);
    const svg = container.querySelector('svg')!;
    act(() => click(svg, 180, 140));
    expect(isSelected(container, 1)).toBe(true);
    expect(rectOf(container, 1).classList.contains(s.c1!)).toBe(true);
    act(() => {
      pointer(svg, 'pointerdown', 215, 150);
      pointer(svg, 'pointerup', 217, 150, { buttons: 0 });
    });
    expect(rectOf(container, 1).classList.contains(s.c2!)).toBe(true);
  });

  it('routes no click for a release the document never saw below the threshold', () => {
    const { container } = render(<RoutingDemo />);
    const svg = container.querySelector('svg')!;
    act(() => click(svg, 60, 70));
    act(() => {
      pointer(svg, 'pointerdown', 60, 70);
      pointer(svg.ownerDocument, 'pointermove', 61, 70, { buttons: 0 });
      pointer(svg, 'pointerup', 61, 70, { buttons: 0 });
    });
    expect(rectOf(container, 0).classList.contains(s.c0!)).toBe(true);
    expect(canceled).toEqual([1]);
  });

  it('puts the selection back when a move of an unselected box is canceled', () => {
    const { container } = render(<RoutingDemo />);
    const svg = container.querySelector('svg')!;
    act(() => click(svg, 60, 70));
    act(() => {
      pointer(svg, 'pointerdown', 180, 140);
      pointer(svg, 'pointermove', 200, 160);
      pointer(svg, 'pointermove', 220, 180);
    });
    expect(isSelected(container, 1)).toBe(true);
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(isSelected(container, 0)).toBe(true);
    expect(isSelected(container, 1)).toBe(false);
    expect(rectOf(container, 1).getAttribute('x')).toBe('160');
    expect(rectOf(container, 1).getAttribute('y')).toBe('120');
  });

  it('ends every press still down when the demo unmounts', () => {
    const { container, unmount } = render(<RoutingDemo />);
    const svg = container.querySelector('svg')!;
    act(() => {
      pointer(svg, 'pointerdown', 60, 70, { pointerId: 1 });
      pointer(svg, 'pointerdown', 300, 60, { pointerId: 2 });
      pointer(svg, 'pointerdown', 180, 140, { pointerId: 3 });
      pointer(svg, 'pointerup', 180, 140, { pointerId: 3, buttons: 0 });
    });
    expect(canceled).toEqual([]);
    unmount();
    expect(canceled.sort()).toEqual([1, 2]);
  });
});
