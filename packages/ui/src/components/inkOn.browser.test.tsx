import { cleanup, render, screen } from '@testing-library/react';
import { cssColorLiteral } from '@weasel-js/paint';
import type { CSSProperties } from 'react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, plaque } from '@weasel-js/ui/components/MotifFrame';
import ink from './inkOn.module.css';

afterEach(cleanup);

/** The alpha of a computed color: `rgb()` and `oklch()` alike, opaque when none is written. */
const alphaOf = (color: string) => Number(/\/\s*([\d.]+)\)$/.exec(color)?.[1] ?? /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(color)?.[1] ?? 1);

const GROUNDS = ['transparent', 'rgb(0 0 0 / 0.1)', 'rgb(255 255 255 / 0.5)'];

it.each(GROUNDS)('draws opaque ink on a ground of %s', (ground) => {
  render(<div data-testid="on" className={ink.inkOn} style={{ '--wzl-ink-ground': ground, color: 'var(--wzl-ink-on)' } as CSSProperties} />);
  expect(alphaOf(getComputedStyle(screen.getByTestId('on')).color)).toBe(1);
});

it.each(GROUNDS)('a plaque tinted %s draws its title in opaque ink', (tint) => {
  render(<MotifFrame title="View" motif={plaque()} tint={cssColorLiteral(tint)}>x</MotifFrame>);
  const title = document.getElementById(screen.getByRole('group', { name: 'View' }).getAttribute('aria-labelledby')!)!;
  expect(alphaOf(getComputedStyle(title).color)).toBe(1);
});

it.each([
  ['#e60000', 'white'],
  ['#00cc00', 'black'],
])('uses the higher-contrast ink on %s', (ground, expected) => {
  render(<div data-testid="on" className={ink.inkOn} style={{ '--wzl-ink-ground': ground, color: 'var(--wzl-ink-on)' } as CSSProperties} />);
  const reference = document.createElement('span');
  reference.style.color = `oklch(${expected === 'white' ? 1 : 0} 0 0)`;
  const element = screen.getByTestId('on');
  element.append(reference);
  expect(getComputedStyle(element).color).toBe(getComputedStyle(reference).color);
});
