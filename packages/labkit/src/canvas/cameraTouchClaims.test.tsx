import { render } from '@testing-library/react';
import type { SurfaceContribution } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import type { CameraGestures } from './cameraGestures';
import { Stage } from './Stage';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };

/** A cancelable touch event on `el` with `count` fingers down on it, or one on each element of `on`, and whether the
 *  camera kept it from the browser. */
function touch(
  el: Element,
  type: 'touchstart' | 'touchmove',
  count: number,
  clientX = 5,
  on: readonly Element[] = Array.from({ length: count }, () => el),
): boolean {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'touches', {
    value: on.map((target) => ({ target, clientX, clientY: 5 })),
  });
  Object.defineProperty(e, 'changedTouches', { value: [{ target: el, clientX, clientY: 5 }] });
  el.dispatchEvent(e);
  return e.defaultPrevented;
}

const underlayOf = (host: Element) => host.querySelector('.lk-stage__underlay') as HTMLElement;
const contentOf = (host: Element) => host.querySelector('.lk-stage__content') as HTMLElement;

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
    const under = underlayOf(mountStage({ drag: false, pinch: 'touch' }));
    expect(touch(under, 'touchstart', 2)).toBe(true);
    expect(touch(under, 'touchmove', 2)).toBe(true);
    expect(touch(under, 'touchmove', 1)).toBe(false);
  });

  it('leaves two fingers to the browser when it takes no touch pinch', () => {
    const under = underlayOf(mountStage({ drag: false, pinch: 'trackpad' }));
    expect(touch(under, 'touchmove', 2)).toBe(false);
  });

  it('counts only the fingers on what its touch policy covers, never one on its overlay or elsewhere', () => {
    const { container } = render(
      <Stage
        size={{ width: 100, height: 100 }}
        view={VIEW}
        onViewChange={() => {}}
        gestures={{ drag: false, pinch: 'touch' }}
        overlay={<button type="button" className="lk-test-overlay" />}
      />,
    );
    const host = container.querySelector('.lk-stage') as HTMLElement;
    const overlay = container.querySelector('.lk-test-overlay') as HTMLElement;
    const elsewhere = document.body;
    expect(touch(underlayOf(host), 'touchmove', 2, 5, [underlayOf(host), overlay])).toBe(false);
    expect(touch(underlayOf(host), 'touchmove', 2, 5, [underlayOf(host), elsewhere])).toBe(false);
    expect(touch(overlay, 'touchmove', 2, 5, [overlay, overlay])).toBe(false);
    expect(touch(underlayOf(host), 'touchmove', 2, 5, [underlayOf(host), contentOf(host)])).toBe(
      true,
    );
  });

  it("keeps a nested camera's fingers and the outer camera's apart", () => {
    const { container } = render(
      <Stage
        size={{ width: 200, height: 200 }}
        view={VIEW}
        onViewChange={() => {}}
        gestures={{ drag: false, pinch: 'touch' }}
      >
        <Stage
          size={{ width: 100, height: 100 }}
          view={VIEW}
          onViewChange={() => {}}
          gestures={{ drag: false, pinch: 'touch' }}
        />
      </Stage>,
    );
    const [outer, inner] = [...container.querySelectorAll<HTMLElement>('.lk-stage')] as [
      HTMLElement,
      HTMLElement,
    ];
    // One finger on each: neither camera has two.
    expect(
      touch(underlayOf(inner), 'touchmove', 2, 5, [underlayOf(inner), underlayOf(outer)]),
    ).toBe(false);
    // Both on one camera: that camera's pinch.
    expect(touch(underlayOf(inner), 'touchmove', 2, 5, [underlayOf(inner), contentOf(inner)])).toBe(
      true,
    );
    expect(touch(underlayOf(outer), 'touchmove', 2, 5, [underlayOf(outer), contentOf(outer)])).toBe(
      true,
    );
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
