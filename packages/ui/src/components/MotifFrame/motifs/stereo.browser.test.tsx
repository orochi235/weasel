import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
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
