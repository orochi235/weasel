import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PointerSession } from '@weasel-js/routing';

const sessions = vi.hoisted(() => [] as PointerSession[]);
vi.mock('@weasel-js/routing', async (importOriginal) => {
  const routing = await importOriginal<typeof import('@weasel-js/routing')>();
  return {
    ...routing,
    openPointerSession: (...args: Parameters<typeof routing.openPointerSession>) => {
      const session = routing.openPointerSession(...args);
      sessions.push(session);
      return session;
    },
  };
});

const { RoutingDemo } = await import('../RoutingDemo');

afterEach(() => {
  cleanup();
  sessions.length = 0;
});

// jsdom's rects are all zeros and the board starts unpanned, so client coords are world coords.
function pointer(target: EventTarget, type: string, x: number, y: number): void {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1 }));
}

const boxA = (container: HTMLElement) => container.querySelector('g g rect')!;

describe('RoutingDemo', () => {
  it('leaves a dragged box where the pointer let go, past the last move sample', () => {
    const { container } = render(<RoutingDemo />);
    const svg = container.querySelector('svg')!;
    act(() => {
      pointer(svg, 'pointerdown', 60, 70);
      pointer(svg, 'pointermove', 75, 80);
      pointer(svg, 'pointermove', 90, 90);
      pointer(svg, 'pointerup', 120, 110);
    });
    expect(boxA(container).getAttribute('x')).toBe('100');
    expect(boxA(container).getAttribute('y')).toBe('90');
  });

  it('ends a press that is still down when the demo unmounts', () => {
    const { container, unmount } = render(<RoutingDemo />);
    act(() => { pointer(container.querySelector('svg')!, 'pointerdown', 60, 70); });
    expect(sessions.at(-1)!.active).toBe(true);
    unmount();
    expect(sessions.at(-1)!.active).toBe(false);
  });
});
