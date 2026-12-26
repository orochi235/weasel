import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, expect, it } from 'vitest';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { Bar } from '@weasel-js/ui/components/Bar';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

// The rule ActionBar.module.css drew before the strip moved onto Bar, restated as the oracle.
const OLD_STRIP = {
  background: 'var(--wzl-surface)',
  border: '1px solid var(--wzl-border)',
  borderRadius: 'var(--wzl-radius-sm)',
  padding: 'var(--wzl-space-1)',
};

const PROPS = [
  'background-color',
  'border-top-width',
  'border-top-style',
  'border-top-color',
  'border-left-width',
  'border-top-left-radius',
  'padding-top',
  'padding-left',
] as const;

const schema: PrefGroup = {
  name: 'Schema',
  children: { on: { kind: 'boolean', name: 'On', description: '', default: false } as PrefLeaf },
};

const read = (el: Element) => {
  const cs = getComputedStyle(el);
  return Object.fromEntries(PROPS.map((p) => [p, cs.getPropertyValue(p)]));
};

it("draws ActionBar's strip, and a schema bar's, as ActionBar's own rule did", () => {
  renderWithIcons(
    <>
      <div data-testid="old" style={OLD_STRIP} />
      <ActionBar group="demo" />
      <PrefsBar schema={schema} label="Schema" framed="segmented" />
    </>,
  );
  const want = read(screen.getByTestId('old'));
  expect(want['border-top-width']).toBe('1px');
  for (const name of ['demo actions', 'Schema']) {
    const bar = screen.getByRole('toolbar', { name });
    expect(read(bar)).toEqual(want);
    expect(getComputedStyle(bar).columnGap).toBe('1px');
    expect(getComputedStyle(bar).userSelect).toBe('none');
  }
});

it('sizes a segmented strip to its buttons, across a block host and down a column one', () => {
  renderWithIcons(
    <div style={{ inlineSize: 600 }}>
      <PrefsBar schema={schema} label="Row" framed="segmented" />
      <PrefsBar schema={schema} label="Column" framed="segmented" orientation="vertical" />
    </div>,
  );
  for (const name of ['Row', 'Column']) {
    const bar = screen.getByRole('toolbar', { name });
    expect(bar.getBoundingClientRect().width).toBeLessThan(200);
  }
});

it('scrolls a segmented strip too long for its room, rather than drawing cells past its border', () => {
  renderWithIcons(
    <div style={{ width: 150 }}>
      <Bar framed="segmented" label="Many">{Array.from({ length: 10 }, (_, i) => <button key={i} type="button">{`cell ${i}`}</button>)}</Bar>
    </div>,
  );
  const bar = screen.getByRole('toolbar', { name: 'Many' });
  expect(bar.getBoundingClientRect().width).toBeLessThanOrEqual(150);
  expect(bar.scrollWidth).toBeGreaterThan(bar.clientWidth);
  expect(getComputedStyle(bar).overflowX).toBe('auto');
});
