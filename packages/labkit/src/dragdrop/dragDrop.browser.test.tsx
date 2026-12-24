import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import '../lab/presentation.browser.test.less';
import { cleanup, render, screen } from '@testing-library/react';
import { defineInstrument, Lab } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { DragGhost } from './DragGhost';

// A palette drag holds its press captured to the palette item, so in a browser
// the canvas never hears the pointer at all: the drop reaches the canvas's
// dispatcher only as a carry. jsdom's capture does nothing, and its layout is
// stubbed, so only here does a real drag land at a real point.

afterEach(cleanup);

interface DropState {
  items: { id: string; x: number; y: number }[];
}

const Drop = defineInstrument<DropState, Record<string, never>>({
  name: 'Drop',
  initialState: () => ({ items: [] }),
  render: ({ state }) => (
    <output data-testid="items">{state.items.map((i) => `${i.id}@${i.x},${i.y}`).join(' ')}</output>
  ),
  canvas: {
    worldSpec: { origin: { x: 0.5, y: 0.5 }, yAxis: 'up' },
    initialView: { zoom: 1, pan: { x: 0, y: 0 } },
    layers: [{ id: 'main', draw: () => undefined }],
  },
  dragDrop: {
    palette: [{ id: 'a', label: 'Item A' }],
    onDrop: (world, item, state) => ({
      items: [...state.items, { id: item.id, x: Math.round(world.x), y: Math.round(world.y) }],
    }),
  },
});

test('a palette item dragged onto the canvas drops at the world point it was released on', async () => {
  const { container } = renderWithIcons(
    <div className="lk-present-frame">
      <Lab instruments={[Drop]} />
    </div>,
  );
  const stack = () => container.querySelector('.lk-canvas-stack') as HTMLElement;
  await expect.poll(() => stack()?.getBoundingClientRect().width ?? 0).toBeGreaterThan(0);
  const r = stack().getBoundingClientRect();

  // 30px right of the canvas's center and 20px above it, at zoom 1 with y up.
  await userEvent.dragAndDrop(screen.getByRole('button', { name: 'Item A' }), stack(), {
    targetPosition: { x: r.width / 2 + 30, y: r.height / 2 - 20 },
  });

  await expect.poll(() => screen.getByTestId('items').textContent).toMatch(/^a@/);
  // The pointer lands on a whole pixel, and the canvas's center need not be one.
  const [x = Number.NaN, y = Number.NaN] = (screen.getByTestId('items').textContent ?? '')
    .slice(2)
    .split(',')
    .map(Number);
  expect(Math.abs(x - 30)).toBeLessThanOrEqual(1);
  expect(Math.abs(y - 20)).toBeLessThanOrEqual(1);
  expect(container.querySelector('.lk-drag-ghost')).toBeNull();
});

test('a palette item released off the canvas drops nothing', async () => {
  const { container } = renderWithIcons(
    <div className="lk-present-frame">
      <Lab instruments={[Drop]} />
    </div>,
  );
  const palette = await screen.findByRole('button', { name: 'Item A' });
  await expect
    .poll(() => container.querySelector('.lk-canvas-stack')?.getBoundingClientRect().width ?? 0)
    .toBeGreaterThan(0);

  await userEvent.dragAndDrop(palette, palette, { targetPosition: { x: 2, y: 2 } });

  expect(screen.getByTestId('items').textContent).toBe('');
  expect(container.querySelector('.lk-drag-ghost')).toBeNull();
});

test.each([
  ['a label', 'left', 10],
  ['a label', 'middle', 0.5],
  ['a label', 'right', -10],
  ['a reason', 'left', 10],
  ['a reason', 'middle', 0.5],
  ['a reason', 'right', -10],
])('a ghost with %s wider than the viewport stays inside it near the %s edge', (long, _, at) => {
  const { clientWidth, clientHeight } = document.documentElement;
  const x = at === 0.5 ? clientWidth / 2 : at < 0 ? clientWidth + at : at;
  const words = 'this slot already holds another item '.repeat(Math.ceil(clientWidth / 100));
  const ghost = (left: number) => (
    <DragGhost
      item={{ id: 'a', label: long === 'a label' ? words : 'Item A' }}
      {...(long === 'a reason' ? { reason: words } : {})}
      screenPos={{ x: left, y: 20 }}
      from={document.body}
    />
  );
  const { rerender } = render(ghost(x));
  const box = () =>
    document.querySelector('.lk-drag-ghost')?.parentElement?.getBoundingClientRect() ??
    new DOMRect();
  const { left, right, bottom, width, height } = box();
  expect(width).toBeGreaterThan(clientWidth / 2);
  expect(left).toBeGreaterThanOrEqual(0);
  expect(right).toBeLessThanOrEqual(clientWidth);
  expect(bottom).toBeLessThanOrEqual(clientHeight);
  const text = document.querySelector('.lk-drag-ghost') as HTMLElement;
  expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
  // Its size is its text's, not the room beside the pointer's.
  rerender(ghost(clientWidth / 3));
  expect([box().width, box().height]).toEqual([width, height]);
});
