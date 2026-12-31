import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, stereo } from '@weasel-js/ui/components/MotifFrame';

// How a stereo frame lays its body out beside its bar is layout, which only a browser has.

afterEach(cleanup);

it.each([
  ['left', 'Titled'],
  ['left', undefined],
  ['top', 'Titled'],
  ['top', undefined],
] as const)('flows inline content on one line in a %s frame titled %s', (side, title) => {
  render(
    <MotifFrame title={title} motif={stereo({ side })}>
      <a href="#a">One</a> <a href="#b">Two</a>
    </MotifFrame>,
  );
  const one = screen.getByText('One').getBoundingClientRect();
  const two = screen.getByText('Two').getBoundingClientRect();
  expect(Math.abs(one.top - two.top)).toBeLessThan(1);
  expect(two.left).toBeGreaterThan(one.right);
});

it('centers short content beside a tall side bar', () => {
  render(
    <MotifFrame title="A LONG SIDEWAYS TITLE" motif={stereo({ side: 'left' })}>
      <div data-testid="row" style={{ height: 20 }} />
    </MotifFrame>,
  );
  const row = screen.getByTestId('row').getBoundingClientRect();
  const el = screen.getByTestId('row').parentElement!;
  const body = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const above = row.top - body.top - parseFloat(cs.paddingTop) - parseFloat(cs.borderTopWidth);
  const below = body.bottom - row.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
  expect(above).toBeGreaterThan(10);
  expect(Math.abs(above - below)).toBeLessThan(2);
});

it('starts content taller than a side frame’s body at the body’s start', () => {
  render(
    <>
      <style>{'.short-stereo { height: 120px; overflow: auto; }'}</style>
      <MotifFrame title="Jacks" motif={stereo({ side: 'left' })} className="short-stereo">
        <div data-testid="first" style={{ height: 100 }} />
        <div style={{ height: 300 }} />
      </MotifFrame>
    </>,
  );
  const first = screen.getByTestId('first');
  const body = first.parentElement!;
  const cs = getComputedStyle(body);
  const contentTop = body.getBoundingClientRect().top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop);
  expect(first.getBoundingClientRect().top).toBeGreaterThanOrEqual(contentTop - 0.5);
});

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

it.each(
  ['vertical-rl', 'vertical-lr'].flatMap((mode) => ['ltr', 'rtl'].flatMap((dir) => SIDES.map((side) => [side, mode, dir] as const))),
)('keeps a %s bar on that edge in %s, %s', (side, mode, dir) => {
  render(
    <div dir={dir} style={{ writingMode: mode } as CSSProperties}>
      <MotifFrame title="Jacks" motif={stereo({ side })}>
        <div style={{ inlineSize: 80, blockSize: 60 }} />
      </MotifFrame>
    </div>,
  );
  const frame = screen.getByRole('group', { name: 'Jacks' });
  const title = screen.getByText('Jacks');
  const bar = title.parentElement!.getBoundingClientRect();
  const body = [...frame.children].find((child) => !child.contains(title))!.getBoundingClientRect();
  if (side === 'top') expect(bar.bottom).toBeLessThanOrEqual(body.top + 1);
  if (side === 'bottom') expect(bar.top).toBeGreaterThanOrEqual(body.bottom - 1);
  if (side === 'left') expect(bar.right).toBeLessThanOrEqual(body.left + 1);
  if (side === 'right') expect(bar.left).toBeGreaterThanOrEqual(body.right - 1);
  // A top or bottom bar reads across.
  if (side === 'top' || side === 'bottom') expect(getComputedStyle(title).writingMode).toBe('horizontal-tb');
});

it.each([false, true])('preserves focus when moving a stereo bar and body (shadow root: %s)', (shadow) => {
  const host = document.body.appendChild(document.createElement('div'));
  const scope = shadow ? host.attachShadow({ mode: 'open' }) : document;
  const container = (shadow ? scope : host).appendChild(document.createElement('div'));
  const frame = (side: 'top' | 'bottom') => (
    <MotifFrame title="Jacks" motif={stereo({ side })} actions={<button type="button">Help</button>}>
      <input aria-label="Gain" />
    </MotifFrame>
  );
  const { rerender, getByRole, unmount } = render(frame('top'), { container, baseElement: container });
  try {
    const action = getByRole('button', { name: 'Help' });
    action.focus();
    rerender(frame('bottom'));
    expect(scope.activeElement).toBe(action);
    const gain = getByRole('textbox', { name: 'Gain' });
    gain.focus();
    rerender(frame('top'));
    expect(scope.activeElement).toBe(gain);
  } finally {
    unmount();
    host.remove();
  }
});

it.each(SIDES)('keeps the stereo bar on the %s when CSS alone changes writing mode', async (side) => {
  const { getByTestId, getByText } = render(
    <div data-testid="scope">
      <MotifFrame title="Jacks" motif={stereo({ side })}>
        <div data-testid="body">Gain</div>
      </MotifFrame>
    </div>,
  );
  const scope = getByTestId('scope');
  for (const mode of ['vertical-rl', 'vertical-lr', 'sideways-lr', 'horizontal-tb']) {
    scope.style.writingMode = mode;
    await waitFor(() => {
      const bar = getByText('Jacks').parentElement!.getBoundingClientRect();
      const body = getByTestId('body').parentElement!.getBoundingClientRect();
      if (side === 'top') expect(bar.bottom).toBeLessThanOrEqual(body.top + 1);
      if (side === 'bottom') expect(bar.top).toBeGreaterThanOrEqual(body.bottom - 1);
      if (side === 'left') expect(bar.right).toBeLessThanOrEqual(body.left + 1);
      if (side === 'right') expect(bar.left).toBeGreaterThanOrEqual(body.right - 1);
    });
  }
});
