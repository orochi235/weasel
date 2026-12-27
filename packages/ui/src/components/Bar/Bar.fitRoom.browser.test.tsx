import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Bar, type BarProps } from '@weasel-js/ui/components/Bar';
import { FitLabel } from '@weasel-js/ui/components/FitLabel';

// The room a bar gets beside what it shares a line with, and along which axis, is layout, which jsdom does not do.

beforeAll(() => document.fonts.load('16px Oswald'));

let errors: string[] = [];
const onError = (e: ErrorEvent) => {
  errors.push(e.message);
  e.preventDefault();
};
beforeEach(() => {
  errors = [];
  window.addEventListener('error', onError);
});
afterEach(() => {
  window.removeEventListener('error', onError);
  cleanup();
});

const frames = async (n = 6) => {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
};

const FORMS = [
  ['Alignment', 'Align', 'Al'],
  ['Distribution', 'Distrib', 'Di'],
  ['Spacing', 'Space', 'Sp'],
] as const;

/** A fitted bar of three labels, each read along the bar. */
const bar = (props: Partial<BarProps> = {}) => (
  <Bar label="Layout" fit {...props}>
    {FORMS.map((forms) => (
      <button key={forms[0]} type="button" aria-label={forms[0]} style={props.orientation === 'vertical' ? { writingMode: 'sideways-lr', inlineSize: 'auto' } : { blockSize: 'var(--wzl-field-h)' }}>
        <FitLabel forms={forms} />
      </button>
    ))}
  </Bar>
);
const tools = () => screen.getByRole('toolbar', { name: 'Layout' });
const shown = () => FORMS.flatMap((f) => screen.queryByRole('button', { name: f[0] })?.textContent ?? []);
const form = (i: number) => FORMS.map((f) => f[i]);
const more = () => screen.queryByRole('button', { name: 'More' });

const MODES: [string, Partial<BarProps>][] = [
  ['with a menu', { overflow: 'menu' }],
  ['framed and scrolling', { framed: true }],
  ['on a band', { framed: 'band' }],
  ['segmented', { framed: 'segmented' }],
];

/** The bar on a flex line `size` long, beside a sibling 120 px long that does not shrink. */
function Line({ size, props }: { size: number; props: Partial<BarProps> }) {
  const down = props.orientation === 'vertical';
  const host: CSSProperties = down ? { display: 'flex', flexDirection: 'column', blockSize: size } : { display: 'flex', inlineSize: size };
  return (
    <div data-testid="host" style={host}>
      {bar(props)}
      <div data-testid="sibling" style={{ flex: '0 0 120px' }} />
    </div>
  );
}

describe.each([['across', {}], ['down', { orientation: 'vertical' as const }]])('a fitted bar %s a flex line beside a sibling of fixed length', (_, way) => {
  it.each(MODES)('shortens, then runs out, in the room the sibling leaves, and recovers, %s', async (_name, mode) => {
    const props = { ...way, ...mode };
    const down = props.orientation === 'vertical';
    const length = (el: Element) => (down ? el.getBoundingClientRect().height : el.getBoundingClientRect().width);
    const { rerender } = render(<Line size={900} props={props} />);
    const room = async (size: number) => {
      rerender(<Line size={size} props={props} />);
      await frames();
      expect(length(screen.getByTestId('sibling'))).toBe(120);
      expect(length(tools()) + 120, `${size}px`).toBeLessThanOrEqual(size + 0.5);
    };
    await room(900);
    expect(shown()).toEqual(form(0));
    const full = length(tools());
    await room(Math.floor(full) + 120 - 10);
    expect(shown()).toEqual(form(1));
    expect(more()).toBeNull();
    await room(170);
    expect(shown().every((text, i) => text === FORMS[i]![2])).toBe(true);
    expect(shown().length < 3).toBe(props.overflow === 'menu');
    await room(900);
    expect(shown()).toEqual(form(0));
    expect(more()).toBeNull();
    expect(length(tools())).toBeCloseTo(full, 0);
    expect(errors).toEqual([]);
  });
});

describe('a fitted vertical bar', () => {
  const inHost = (host: CSSProperties, props: Partial<BarProps>): ReactNode => <div style={host}>{bar({ orientation: 'vertical', ...props })}</div>;

  it.each(MODES)('shortens when short of height and lengthens when the height returns, its width the same, %s', async (_, mode) => {
    const at = (blockSize: number) => inHost({ blockSize, inlineSize: 60 }, mode);
    const { rerender } = render(at(600));
    await frames();
    expect(shown()).toEqual(form(0));
    const full = Array.from(tools().children, (el) => el.getBoundingClientRect().bottom).reduce((a, b) => Math.max(a, b)) - tools().getBoundingClientRect().top;
    rerender(at(Math.floor(full) - 10));
    await frames();
    expect(shown()).toEqual(form(1));
    rerender(at(600));
    await frames();
    expect(shown()).toEqual(form(0));
    expect(errors).toEqual([]);
  });

  it('goes on stretching to a row that grows', async () => {
    const at = (blockSize: number) => inHost({ display: 'flex', blockSize }, { framed: true });
    const { rerender } = render(at(300));
    await frames();
    for (const size of [90, 400, 700]) {
      rerender(at(size));
      await frames();
      expect(tools().clientHeight + 2 + 2 * Number.parseFloat(getComputedStyle(tools()).marginTop)).toBe(size);
    }
    expect(shown()).toEqual(form(0));
  });

  it('refits along the line it turns to', async () => {
    const at = (orientation: 'horizontal' | 'vertical') => <div style={{ blockSize: 60, inlineSize: 600 }}>{bar({ orientation, framed: true })}</div>;
    const { rerender } = render(at('vertical'));
    await frames();
    expect(shown()).toEqual(form(2));
    rerender(at('horizontal'));
    await frames();
    expect(shown()).toEqual(form(0));
    expect(tools().clientWidth).toBeGreaterThan(500);
  });
});

it('keeps the height of one line when its host turns from a row to a column, and fills it', async () => {
  const at = (flexDirection: 'row' | 'column') => <div style={{ display: 'flex', flexDirection, inlineSize: 700, blockSize: 500 }}>{bar({ framed: 'band' })}</div>;
  const { rerender } = render(at('row'));
  await frames();
  const height = 60;
  rerender(at('column'));
  await frames();
  expect(tools().offsetWidth).toBe(700);
  expect(tools().offsetHeight).toBeLessThan(height);
  rerender(at('row'));
  await frames();
  expect(tools().offsetWidth).toBeLessThan(500);
  expect(shown()).toEqual(form(0));
});
