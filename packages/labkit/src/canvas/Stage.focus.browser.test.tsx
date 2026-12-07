import '../styles.less';
import './Stage.focus.browser.test.less';
import { cleanup, render } from '@testing-library/react';
import { CanvasStack, Stage } from '@weasel-js/labkit/canvas';
import { afterEach, expect, test, vi } from 'vitest';

// A clipping host that is also a scroll container lets focus scroll its content out from under the camera.

afterEach(cleanup);

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };

test('focusing stage content past its edge leaves the viewport unscrolled', () => {
  const { container } = render(
    <div className="lk-test-camera-box">
      <Stage size={{ width: 400, height: 100 }} view={VIEW} onViewChange={vi.fn()}>
        <button type="button" className="lk-test-far">
          far
        </button>
      </Stage>
    </div>,
  );
  const host = container.querySelector<HTMLElement>('.lk-stage');
  container.querySelector<HTMLElement>('.lk-test-far')?.focus();
  expect(host?.scrollLeft).toBe(0);
  expect(host?.scrollTop).toBe(0);
});

test('focusing a canvas stack overlay control past its edge leaves the stack unscrolled', () => {
  const { container } = render(
    <CanvasStack layers={[]} view={VIEW} onViewChange={vi.fn()} width={200} height={100}>
      <button type="button" className="lk-test-far">
        far
      </button>
    </CanvasStack>,
  );
  const host = container.querySelector<HTMLElement>('.lk-canvas-stack');
  container.querySelector<HTMLElement>('.lk-test-far')?.focus();
  expect(host?.scrollLeft).toBe(0);
});
