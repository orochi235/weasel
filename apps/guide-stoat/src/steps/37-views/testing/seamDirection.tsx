import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect } from 'vitest';

/** Mounts an example in a frame wide enough for its seam named `seam` to move both ways, and expects a drag and the
 *  arrow keys to move the seam the way they go, left to right, then right to left, then back. */
export async function expectSeamFollows(example: ReactNode, seam: string): Promise<void> {
  const app = render(<div style={{ width: 1000, height: 700 }}>{example}</div>);
  const frame = app.container.firstElementChild as HTMLElement;
  const handle = app.getByRole('separator', { name: seam });
  const middle = () => {
    const { left, width } = handle.getBoundingClientRect();
    return left + width / 2;
  };
  for (const dir of ['ltr', 'rtl', 'ltr']) {
    frame.dir = dir;
    // The direction is heard after the attribute changes; the seam's side settles a frame later.
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    await new Promise((resolve) => { requestAnimationFrame(resolve); });
    const from = middle();
    const at = { clientY: handle.getBoundingClientRect().top + 10, button: 0, pointerId: 1 };
    fireEvent.pointerDown(handle, { ...at, clientX: from });
    fireEvent.pointerMove(document, { ...at, clientX: from + 30 });
    fireEvent.pointerUp(document, { ...at, clientX: from + 30 });
    await expect.poll(() => Math.round(middle() - from)).toBe(30);
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    await expect.poll(() => Math.round(middle() - from)).toBe(29);
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    await expect.poll(() => Math.round(middle() - from)).toBe(30);
  }
}
