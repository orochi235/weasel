import { useRef } from 'react';
import { useFloatingPlacement } from './useFloatingPlacement';
import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { Corner } from 'windease';
import { FloatingPanel } from './FloatingPanel';
import t from './FloatingPanel.browser.test.module.css';

// How wide an absolutely positioned box lays out is layout, which jsdom does not do.

afterEach(cleanup);

const WRAPPING = 'a line of wrapping text '.repeat(40);
const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
};

it('keeps a panel of wrapping text the same width wherever in its container it sits', async () => {
  const ui = (anchor: Corner) => <div className={t.host}><FloatingPanel anchor={anchor}>{WRAPPING}</FloatingPanel></div>;
  const { container, rerender } = render(ui('top-left'));
  const panel = container.querySelector(`.${t.host} > div`) as HTMLElement;
  await frames(4);
  const atLeft = panel.getBoundingClientRect().width;
  rerender(ui('top-right'));
  await frames(4);
  expect(Math.abs(panel.getBoundingClientRect().width - atLeft)).toBeLessThan(0.5);
  expect(atLeft).toBeLessThanOrEqual(400);
});

function movePanel(panel: HTMLElement, distance: number) {
  const rect = panel.getBoundingClientRect();
  const pointer = { pointerId: 1, isPrimary: true, pointerType: 'mouse', buttons: 1, button: 0 };
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;
  fireEvent.pointerDown(panel, { ...pointer, clientX, clientY });
  fireEvent.pointerMove(document, { ...pointer, clientX: clientX + distance, clientY });
  fireEvent.pointerUp(document, { ...pointer, buttons: 0, clientX: clientX + distance, clientY });
}

it.each(['scaleX(-1)', 'rotate(90deg)'])('a panel follows horizontal pointer travel through %s', async (transform) => {
  const { getByText } = render(
    <div style={{ position: 'relative', width: 400, height: 360, transform }}>
      <FloatingPanel value={{ x: 150, y: 150, anchor: null }} snapCorners={[]}>Move me</FloatingPanel>
    </div>,
  );
  const panel = getByText('Move me');
  await waitFor(() => expect(panel).toHaveAttribute('data-placed'));
  const before = panel.getBoundingClientRect();
  movePanel(panel, 40);
  const after = panel.getBoundingClientRect();
  expect(after.left - before.left).toBeCloseTo(40, 0);
  expect(after.top - before.top).toBeCloseTo(0, 0);
});

const WORKSPACE_START = { x: 0, y: 0, anchor: 'top-left' } as const;

function Workspace({ positioned = false, scale = 1 }: { positioned?: boolean; scale?: number }) {
  const parent = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { placed, style, startDrag } = useFloatingPlacement({
    panelRef: panel, containerRef: parent, placement: WORKSPACE_START,
    onPlacementChange: () => {}, snapCorners: [],
  });
  return <div style={{ position: 'relative', width: 460, height: 320 }}>
    <div ref={parent} data-testid="workspace" style={{ width: 180, height: 140, transform: `scale(${scale})`, transformOrigin: 'top left' }} />
    <div style={{ position: positioned ? 'relative' : 'static', marginLeft: 70 }}>
      <div ref={panel} style={{ ...style, width: 80, height: 30 }} data-placed={placed || undefined} onPointerDown={startDrag}>Panel</div>
    </div>
  </div>;
}

it('uses the panel block for travel and the scaled workspace for clamping', async () => {
  const { getByText, getByTestId } = render(<Workspace scale={2} />);
  const panel = getByText('Panel');
  await waitFor(() => expect(panel).toHaveAttribute('data-placed'));
  const before = panel.getBoundingClientRect();
  movePanel(panel, 40);
  expect(panel.getBoundingClientRect().left - before.left).toBeCloseTo(40, 0);
  movePanel(panel, 500);
  const edge = getByTestId('workspace').getBoundingClientRect().right;
  expect(panel.getBoundingClientRect().right).toBeCloseTo(edge, 0);
});

it('keeps the workspace anchor when a wrapper becomes the containing block', async () => {
  const { getByText, rerender } = render(<Workspace />);
  const panel = getByText('Panel');
  await waitFor(() => expect(panel).toHaveAttribute('data-placed'));
  const before = panel.getBoundingClientRect();
  rerender(<Workspace positioned />);
  const after = panel.getBoundingClientRect();
  expect(after.left).toBeCloseTo(before.left, 0);
  expect(after.top).toBeCloseTo(before.top, 0);
});
