import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyField, PropertyList } from '@weasel-js/ui/components/Properties';

// Whether a glyph that hangs past the number stays inside the readout is layout, which jsdom does not do.

afterEach(cleanup);

test('a read-only number keeps the glyph its unit attaches inside its readout', () => {
  render(
    <div style={{ width: 260 }}>
      <PropertyList>
        <PropertyField kind="number" label="Angle" value={90} unit="deg" readOnly layout="inline" onChange={() => {}} />
      </PropertyList>
    </div>,
  );
  const readout = screen.getByRole('status', { name: 'Angle' });
  const glyph = readout.querySelector('[data-part="unit"]')!;
  expect(glyph.getBoundingClientRect().right).toBeLessThanOrEqual(readout.getBoundingClientRect().right + 0.5);
});
