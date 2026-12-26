import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { useSplit } from './split';

// Whether the row narrows the seam is layout, which jsdom does not do.

const RANGE = { value: 400, min: 200, max: 600 };

afterEach(cleanup);

/** A row `rowWidth` wide holding two panes and the seam between them, the left pane sized by it. */
function Row({ rowWidth }: { rowWidth: number }) {
  const [committed, setCommitted] = useState(RANGE.value);
  const { row, width, seam } = useSplit(RANGE, committed, setCommitted);
  return (
    <div ref={row} style={{ display: 'flex', width: rowWidth, height: 100 }}>
      <div data-testid="left" style={{ flexShrink: 0, width }} />
      <ResizeHandle {...seam} aria-label="Resize" />
      <div data-testid="right" style={{ flex: 1, minWidth: 0 }} />
    </div>
  );
}

const widthOf = (el: HTMLElement) => el.getBoundingClientRect().width;

it('keeps the committed width through a drag canceled in a narrow row', async () => {
  const app = render(<Row rowWidth={500} />);
  const left = app.getByTestId('left');
  // 500 less the seam's 4 leaves 296 once the right pane keeps its 200.
  await expect.poll(() => widthOf(left)).toBe(296);

  const handle = app.getByRole('separator', { name: 'Resize' });
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 300 });
  fireEvent.pointerMove(document, { pointerId: 1, clientX: 250 });
  await expect.poll(() => widthOf(left)).toBe(246);
  fireEvent.keyDown(window, { key: 'Escape' });
  await expect.poll(() => widthOf(left)).toBe(296);

  app.rerender(<Row rowWidth={1200} />);
  await expect.poll(() => widthOf(left)).toBe(400);
});

it('keeps a press released where it began from changing the committed width', async () => {
  const app = render(<Row rowWidth={500} />);
  const left = app.getByTestId('left');
  await expect.poll(() => widthOf(left)).toBe(296);

  const handle = app.getByRole('separator', { name: 'Resize' });
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 300 });
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 300 });

  app.rerender(<Row rowWidth={1200} />);
  await expect.poll(() => widthOf(left)).toBe(400);
});

it('commits the width a drag ends on', async () => {
  const app = render(<Row rowWidth={1200} />);
  const left = app.getByTestId('left');
  await expect.poll(() => widthOf(left)).toBe(400);

  const handle = app.getByRole('separator', { name: 'Resize' });
  fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 400 });
  fireEvent.pointerMove(document, { pointerId: 1, clientX: 450 });
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 450 });
  await expect.poll(() => widthOf(left)).toBe(450);

  app.rerender(<Row rowWidth={500} />);
  await expect.poll(() => widthOf(left)).toBe(296);
  app.rerender(<Row rowWidth={1200} />);
  await expect.poll(() => widthOf(left)).toBe(450);
});

it('leaves the far pane its least width with the seam at End', async () => {
  const app = render(<Row rowWidth={504} />);
  const left = app.getByTestId('left');
  const right = app.getByTestId('right');
  fireEvent.keyDown(app.getByRole('separator', { name: 'Resize' }), { key: 'End' });
  await expect.poll(() => widthOf(left)).toBe(300);
  expect(widthOf(right)).toBe(200);
});
