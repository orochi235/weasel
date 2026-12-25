import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyRow } from '@weasel-js/ui/components/Properties';

// A row's layout rules reach its own label only: a row nested in its control keeps its own label's sizing.

afterEach(cleanup);

const labelOf = (text: string) => screen.getByText(text).closest('[data-property-row]')!.querySelector(':scope > span')!;

test.each([
  ['a color row', 'color', 'default'],
  ['an inline row', 'default', 'inline'],
] as const)('a nested default inline row keeps its label from shrinking inside %s', (_, variant, layout) => {
  render(
    <div style={{ width: 240 }}>
      <PropertyRow label="Outer" variant={variant} layout={layout === 'default' ? undefined : layout}>
        <div>
          <PropertyRow label="Inner_label_long" layout="inline"><input style={{ width: 400 }} /></PropertyRow>
        </div>
      </PropertyRow>
    </div>,
  );
  const style = getComputedStyle(labelOf('Inner_label_long'));
  expect(style.flexShrink).toBe('0');
  expect(style.flexGrow).toBe('0');
});

test.each([
  ['a color row', 'color', undefined],
  ['an inline row', 'default', 'inline'],
] as const)('a nested block row\'s label keeps the block sizing inside %s', (_, variant, layout) => {
  render(
    <PropertyRow label="Outer" variant={variant} layout={layout}>
      <div>
        <PropertyRow label="Inner" layout="block"><input /></PropertyRow>
      </div>
    </PropertyRow>,
  );
  const style = getComputedStyle(labelOf('Inner'));
  expect(style.flexShrink).toBe('1');
  expect(style.gridColumnStart).toBe('auto');
});
