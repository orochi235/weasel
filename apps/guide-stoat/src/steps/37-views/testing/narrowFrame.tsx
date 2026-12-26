import { fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect } from 'vitest';

/** A phone's width, in CSS pixels, and the least of it either pane may be left with. */
const FRAME = 375;
const LEAST = 100;

/** Mounts an example in a phone-wide frame, sends its seam named `seam` as far as it goes each way, and expects both
 *  panes beside it to keep some width and stay inside the frame. */
export async function expectPanesFit(example: ReactNode, seam: string): Promise<void> {
  const app = render(<div data-testid="frame" style={{ width: FRAME, height: 640 }}>{example}</div>);
  const frame = app.getByTestId('frame').getBoundingClientRect();
  for (const key of ['End', 'Home']) {
    const handle = app.getByRole('separator', { name: seam });
    fireEvent.keyDown(handle, { key });
    for (const side of ['previousElementSibling', 'nextElementSibling'] as const) {
      const box = () => handle[side]!.getBoundingClientRect();
      await expect.poll(() => box().width).toBeGreaterThanOrEqual(LEAST);
      await expect.poll(() => box().left).toBeGreaterThanOrEqual(frame.left);
      await expect.poll(() => box().right).toBeLessThanOrEqual(frame.right);
    }
  }
}
