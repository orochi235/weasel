import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyField, PropertyRow } from '@weasel-js/ui/components/Properties';

// Which edge a readout sits on is a layout question, so only a real browser can answer it.

afterEach(cleanup);

const box = (el: Element) => el.getBoundingClientRect();

test.each(['ltr', 'rtl'] as const)('a block row\'s readout sits at the edge opposite its label under %s', (dir) => {
  render(
    <div dir={dir} style={{ width: 240 }}>
      <PropertyRow label="Gap" layout="block" readout="42"><input /></PropertyRow>
    </div>,
  );
  const label = box(screen.getByText('Gap'));
  const out = box(document.querySelector('[data-row-readout]')!);
  const row = box(document.querySelector('[data-property-row]')!);
  if (dir === 'ltr') {
    expect(row.right - out.right).toBeLessThan(4);
    expect(out.left).toBeGreaterThan(label.right + 20);
  } else {
    expect(out.left - row.left).toBeLessThan(4);
    expect(out.right).toBeLessThan(label.left - 20);
  }
});

test.each(['block', 'inline'] as const)('a %s slider row\'s readout aligns its digits to the end under rtl', (layout) => {
  render(
    <div dir="rtl" style={{ width: 260 }}>
      <PropertyField kind="number" control="slider" layout={layout} label="Blur" value={4} min={0} max={10} unit="px" onChange={() => {}} />
    </div>,
  );
  const input = screen.getByRole('spinbutton');
  expect(getComputedStyle(input).textAlign).toBe('end');
});

test('inline selects align their selected value to the trailing edge under RTL', () => {
  render(
    <div dir="rtl">
      <PropertyRow label="Native" layout="inline"><select aria-label="Native"><option>First</option></select></PropertyRow>
    </div>,
  );
  const select = screen.getByRole('combobox');
  expect(getComputedStyle(select).textAlign).toBe('end');
  expect(getComputedStyle(select).textAlignLast).toBe('end');
});
