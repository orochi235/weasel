import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup } from '@testing-library/react';
import { Along } from '@weasel-js/ui/components/Along';
import { Jog } from '@weasel-js/ui/components/Jog';
import { afterEach, expect, test, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';

afterEach(cleanup);

const LONG = 'the caption sits last, where it cannot shove the row, however long it runs';
const dial = (caption: string, size: number, scrub: boolean) => (
  <div style={{ position: 'relative', width: size, height: size }}>
    <Along arc={{ start: 270, end: 90, inset: 16 }}>
      <Jog index={2} count={24} playing={false} onPlayingChange={() => {}} onStep={() => {}} onSeek={scrub ? () => {} : undefined} caption={caption} />
    </Along>
  </div>
);
const part = (root: Element, key: string) => root.querySelector<HTMLElement>(`[data-jog-part="${key}"]`)!;
/** Where the row starts, once its parts are measured. */
const start = (root: Element) => part(root, 'prev').getBoundingClientRect().left;

test('a longer caption leaves the buttons and the scrubber room along a curve', async () => {
  const { container, rerender } = renderWithIcons(dial('intro', 280, true));
  await vi.waitFor(() => expect(part(container, 'caption').offsetWidth).toBeGreaterThan(0));
  const [left, short] = [start(container), part(container, 'caption').offsetWidth];
  rerender(dial(LONG, 280, true));
  await vi.waitFor(() => expect(part(container, 'caption').offsetWidth).not.toBe(short));
  expect(start(container)).toBeCloseTo(left, 0);
  const text = part(container, 'caption').firstElementChild!;
  expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
});

test('a cut caption grows back when its run lengthens', async () => {
  const { container, rerender } = renderWithIcons(dial(LONG, 280, false));
  await vi.waitFor(() => expect(part(container, 'caption').offsetWidth).toBeGreaterThan(0));
  const cut = part(container, 'caption').offsetWidth;
  rerender(dial(LONG, 900, false));
  await vi.waitFor(() => {
    const text = part(container, 'caption').firstElementChild!;
    expect(text.clientWidth).toBeGreaterThan(cut);
    expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth + 1);
  });
});
