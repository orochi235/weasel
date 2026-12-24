import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Legend } from '@weasel-js/ui/components/Legend';

afterEach(cleanup);

test('a label too long for its host wraps inside it', () => {
  const label = 'Projected operating costs for the next quarter';
  render(<div data-testid="host" style={{ width: 140 }}><Legend entries={[{ key: 'a', label, color: 'red' }]} /></div>);
  const host = screen.getByTestId('host').getBoundingClientRect();
  expect(screen.getByText(label).getBoundingClientRect().right).toBeLessThanOrEqual(host.right);
});
