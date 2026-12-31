import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyField } from '../PropertyField';
import type { PropertyRowLayout } from '../row/PropertyRow';

afterEach(cleanup);

const LAYOUTS: PropertyRowLayout[] = ['inline', 'block'];

test.each(LAYOUTS.flatMap((layout) => [110, 160, 220, 320].map((width) => [layout, width] as const)))(
  'an %s row %ipx wide shows its unit whole, inside the row',
  (layout, width) => {
    const { container } = render(
      <div style={{ width }}>
        <PropertyField layout={layout} kind="quantity" label="Margin" value={12} unit="mm" units={['mm', 'cm', 'km']} onChange={() => {}} onUnitChange={() => {}} />
      </div>,
    );
    const picker = screen.getByRole('button', { name: /Margin unit/ });
    const value = picker.querySelector('span')!;
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    const row = container.firstElementChild!.getBoundingClientRect();
    expect(picker.getBoundingClientRect().right).toBeLessThanOrEqual(row.right + 0.5);
    expect(screen.getByRole('spinbutton', { name: 'Margin' }).getBoundingClientRect().width).toBeGreaterThan(24);
  },
);
