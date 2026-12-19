import '@weasel-js/theme/tokens.css';
import '../../canvas-kit-demo.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { RigToolsDemo } from '../RigToolsDemo';
import { withIcons } from '../../testIcons';

afterEach(cleanup);

test('the sleeve lies along the bones', async () => {
  await page.viewport(1000, 800);
  const { container } = render(<RigToolsDemo />, { wrapper: withIcons });
  const canvas = () => container.querySelector('canvas');
  await expect.poll(canvas, { timeout: 8000 }).toBeTruthy();
  // Mid-forearm, on the bones' line and near the sleeve's upper edge.
  const tan = [212, 165, 116, 255];
  const scale = () => canvas()!.width / canvas()!.getBoundingClientRect().width;
  await expect.poll(() => pixelAt(canvas()!, Math.round(380 * scale()), Math.round(230 * scale())), { timeout: 8000 }).toEqual(tan);
  expect(pixelAt(canvas()!, Math.round(380 * scale()), Math.round(218 * scale()))).toEqual(tan);
});
