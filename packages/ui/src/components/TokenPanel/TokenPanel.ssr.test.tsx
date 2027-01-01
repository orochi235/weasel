import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { TokenPanel } from './TokenPanel';

/** A 2D context that takes any fill style and paints it red, as a browser converts a relative color. */
const canvas = { fillStyle: '', clearRect() {}, fillRect() {}, getImageData: () => ({ data: Uint8ClampedArray.of(255, 0, 0, 255) }) };

it('hydrates a color only the browser converts from the server’s swatch, then draws its picker', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => canvas as unknown as CanvasRenderingContext2D);
  const panel = <TokenPanel tokens={[{ name: '--relative', type: 'color', group: 'relative', value: 'color(from red display-p3 1 0 0)' }]} onChange={() => {}} />;
  const html = renderToString(panel);
  expect(html).not.toContain('type="color"');
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  const onRecoverableError = vi.fn();
  const root = await act(async () => hydrateRoot(host, panel, { onRecoverableError }));
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(host.querySelector('input[type="color"]')).toHaveValue('#ff0000');
  act(() => root.unmount());
  host.remove();
});
