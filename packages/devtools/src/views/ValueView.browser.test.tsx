import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { ValueView } from './ValueView';

// Whether runs of spaces collapse is the stylesheet's to say, which jsdom does not resolve.

afterEach(cleanup);

test('keys that differ only in whitespace are drawn differently', () => {
  renderWithIcons(<ValueView label="cities" value={{ 'New York': 1, 'New  York': 2, Paris: 3, ' Paris': 4 }} />);
  const keys = Array.from(screen.getByRole('group', { name: 'cities' }).children, (row) => row.firstElementChild!);
  const widths = Object.fromEntries(keys.map((k) => [k.textContent, k.getBoundingClientRect().width]));
  expect(widths['New  York']).toBeGreaterThan(widths['New York']!);
  expect(widths[' Paris']).toBeGreaterThan(widths['Paris']!);
});
