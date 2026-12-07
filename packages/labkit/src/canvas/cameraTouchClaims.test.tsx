import { render } from '@testing-library/react';
import type { SurfaceContribution } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import type { CameraGestures } from './cameraGestures';
import { Stage } from './Stage';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };

/** A cancelable touch event on `el` with `count` fingers down, and whether the camera kept it from the browser. */
function touch(el: Element, type: 'touchstart' | 'touchmove', count: number, clientX = 5): boolean {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'touches', { value: { length: count } });
  Object.defineProperty(e, 'changedTouches', { value: [{ clientX, clientY: 5 }] });
  el.dispatchEvent(e);
  return e.defaultPrevented;
}

function mountStage(gestures: CameraGestures, contributions?: SurfaceContribution[]): HTMLElement {
  const { container } = render(
    <Stage
      size={{ width: 100, height: 100 }}
      view={VIEW}
      onViewChange={() => {}}
      gestures={gestures}
      contributions={contributions}
    />,
  );
  const host = container.querySelector<HTMLElement>('.lk-stage');
  if (!host) throw new Error('no stage host');
  return host;
}

describe('a camera that lets one finger scroll the page', () => {
  it('keeps a two-finger touch, its pinch, from the browser, and leaves one finger to it', () => {
    const host = mountStage({ drag: false, pinch: 'touch' });
    expect(touch(host, 'touchstart', 2)).toBe(true);
    expect(touch(host, 'touchmove', 2)).toBe(true);
    expect(touch(host, 'touchmove', 1)).toBe(false);
  });

  it('leaves two fingers to the browser when it takes no touch pinch', () => {
    const host = mountStage({ drag: false, pinch: 'trackpad' });
    expect(touch(host, 'touchmove', 2)).toBe(false);
  });

  it("keeps a press on a contribution's affordance from the browser, and leaves bare stage to it", () => {
    // A ruler strip down the left edge, which a contributed drag pulls a guide from.
    const ruler = {
      id: 'rulers',
      layers: [{ id: 'ruler-strip', hitTest: (x: number) => (x < 20 ? {} : null) }],
    } as unknown as SurfaceContribution;
    const host = mountStage({ drag: false }, [ruler]);
    expect(touch(host, 'touchstart', 1, 5)).toBe(true);
    expect(touch(host, 'touchstart', 1, 50)).toBe(false);
  });
});
