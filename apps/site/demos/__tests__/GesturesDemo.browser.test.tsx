import '../../canvas-kit-demo.css';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { clientToCanvas } from '@weasel-js/routing';
import { GesturesDemo } from '../GesturesDemo';
import { HANDLE_RECT, H, W } from '../GesturesDemo.draw';

afterEach(cleanup);

test('the local-space hit target sits on the drawn rect, in the coordinates the canvas draws in', async () => {
  const view = render(<GesturesDemo />);
  await act(async () => { fireEvent.click(view.getByRole('radio', { name: 'local-space' })); });
  const canvas = view.container.querySelector('canvas')!;
  const hit = view.container.querySelector<HTMLElement>('.ckd-gestures-hit')!.getBoundingClientRect();
  // The 2D context draws from the content box; clientToCanvas measures from the border box.
  expect([canvas.clientLeft, canvas.clientTop]).toEqual([0, 0]);
  expect(clientToCanvas(canvas, hit.left, hit.top)).toEqual([HANDLE_RECT.x, HANDLE_RECT.y]);
  expect([hit.width, hit.height]).toEqual([HANDLE_RECT.width, HANDLE_RECT.height]);
  const surface = view.container.querySelector('.ckd-gestures-surface')!;
  expect([surface.clientWidth, surface.clientHeight]).toEqual([W, H]);
});
