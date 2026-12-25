import '../styles.less';
import { cleanup, render } from '@testing-library/react';
import { CanvasStack, Stage } from '@weasel-js/labkit/canvas';
import { afterEach, expect, test } from 'vitest';
import type { CameraGestures } from './cameraGestures';

// `touch-action` is what decides whether a finger scrolls the page, and only a
// browser resolves it from the stylesheet.

afterEach(cleanup);

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };

function touchActions(gestures?: CameraGestures): string[] {
  const { container } = render(
    <>
      <Stage
        size={{ width: 10, height: 10 }}
        view={VIEW}
        onViewChange={() => {}}
        gestures={gestures}
      />
      <CanvasStack layers={[]} view={VIEW} onViewChange={() => {}} gestures={gestures} />
    </>,
  );
  return [...container.querySelectorAll('.lk-stage__underlay, .lk-canvas-stack__layers')].map(
    (el) => getComputedStyle(el).touchAction,
  );
}

/** Each touch-action from `el` up to the document, which the browser intersects to decide what a touch on `el` may do. */
function touchActionsAbove(el: Element | null): string[] {
  const out: string[] = [];
  for (let at = el; at; at = at.parentElement) out.push(getComputedStyle(at).touchAction);
  return out;
}

test('a camera that pans takes every touch', () => {
  expect(touchActions()).toEqual(['none', 'none']);
});

test('a camera that does not pan lets one finger scroll the page and keeps the pinch', () => {
  expect(touchActions({ drag: false })).toEqual(['pan-x pan-y', 'pan-x pan-y']);
});

test('a camera that pans but takes no touch pinch leaves two fingers to pinch-zoom the page', () => {
  expect(touchActions({ pinch: false })).toEqual(['pinch-zoom', 'pinch-zoom']);
  expect(touchActions({ pinch: 'trackpad' })).toEqual(['pinch-zoom', 'pinch-zoom']);
});

test('a camera that takes no touch leaves it all to the browser', () => {
  expect(touchActions({ drag: false, pinch: false })).toEqual(['auto', 'auto']);
});

test("a camera's touch policy does not reach the controls in its overlay", () => {
  const { container } = render(
    <>
      <Stage
        size={{ width: 10, height: 10 }}
        view={VIEW}
        onViewChange={() => {}}
        overlay={<input type="range" className="lk-test-stage-range" />}
      />
      <CanvasStack layers={[]} view={VIEW} onViewChange={() => {}}>
        <input type="range" className="lk-test-stack-range" />
      </CanvasStack>
    </>,
  );
  for (const control of ['.lk-test-stage-range', '.lk-test-stack-range']) {
    expect(touchActionsAbove(container.querySelector(control)).every((t) => t === 'auto')).toBe(
      true,
    );
  }
});
