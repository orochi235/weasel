import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { NumberField } from '@weasel-js/ui/components/NumberField';

// The frame carries the disabled dimming, so a stepper inside it must not dim a second time.

afterEach(cleanup);

test.each([
  ['disabled', {}],
  ['held disabled', { disabledReason: 'Locked by the layer' }],
])('a %s NumberField leaves its steppers at full opacity inside the dimmed frame', (_, extra) => {
  render(<NumberField aria-label="Width" defaultValue={4} disabled {...extra} />);
  for (const name of ['Increase Width', 'Decrease Width']) {
    expect(getComputedStyle(screen.getByRole('button', { name })).opacity).toBe('1');
  }
});
