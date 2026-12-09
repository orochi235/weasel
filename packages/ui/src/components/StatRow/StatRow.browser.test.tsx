import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { StatRow } from '@weasel-js/ui/components/StatRow';

afterEach(cleanup);

test('lines up the figures of a row whose words wrap to different heights', () => {
  render(
    <div style={{ width: 180 }}>
      <StatRow aria-label="Glance" stats={[
        { label: 'left', value: '7', accent: 'red' },
        { label: 'found in the last several passes', value: '42', accent: 'blue' },
      ]} />
    </div>,
  );
  const [short, long] = [screen.getByText('left'), screen.getByText('found in the last several passes')];
  expect(long.getBoundingClientRect().height).toBeGreaterThan(short.getBoundingClientRect().height);
  expect(screen.getByText('7').getBoundingClientRect().top).toBeCloseTo(screen.getByText('42').getBoundingClientRect().top, 0);
});
