import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Input } from '@weasel-js/ui/components/Input';
import { PropertyRow } from '@weasel-js/ui/components/Properties';

// Dimming multiplies down the tree, so only a real browser can say a held readout is dimmed once.

afterEach(cleanup);

/** The opacity `el` is drawn at: its own times every ancestor's up to `top`. */
function drawnOpacity(el: Element, top: Element): number {
  let product = 1;
  for (let at: Element | null = el; at && at !== top.parentElement; at = at.parentElement) {
    product *= Number.parseFloat(getComputedStyle(at).opacity);
  }
  return product;
}

test.each(['block', 'inline'] as const)('a kit Input in a disabled %s row\'s readout is dimmed once', (layout) => {
  render(
    <PropertyRow label="Width" layout={layout} disabled readout={<Input aria-label="Width readout" defaultValue="4" />}>
      <input aria-label="Width control" />
    </PropertyRow>,
  );
  const input = screen.getByRole('textbox', { name: 'Width readout' });
  const rowEl = input.closest('[data-property-row]')!;
  expect(drawnOpacity(input, rowEl)).toBeCloseTo(0.5, 2);
});
