import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { StatRow } from '@weasel-js/ui/components/StatRow';

afterEach(cleanup);

test('lines up the figures of a row whose words wrap to different heights', () => {
  render(
    <div>
      {/* A layout that caps a word's width, as a narrow panel's column would. */}
      <style>{'.capped dt { max-inline-size: 80px; }'}</style>
      <StatRow aria-label="Glance" className="capped" stats={[
        { label: 'left', value: '7', accent: 'red' },
        { label: 'found in the last several passes', value: '42', accent: 'blue' },
      ]} />
    </div>,
  );
  const [short, long] = [screen.getByText('left'), screen.getByText('found in the last several passes')];
  expect(long.getBoundingClientRect().height).toBeGreaterThan(short.getBoundingClientRect().height);
  expect(screen.getByText('7').getBoundingClientRect().top).toBeCloseTo(screen.getByText('42').getBoundingClientRect().top, 0);
});

test('holds a short clock to the width of a long one', () => {
  render(<StatRow aria-label="Glance" stats={[
    { label: 'a', value: '0:05', tone: 'clock' },
    { label: 'b', value: '10:00:00', tone: 'clock' },
  ]} />);
  const width = (text: string) => screen.getByText(text).getBoundingClientRect().width;
  expect(width('0:05')).toBeCloseTo(width('10:00:00'), 0);
});

test('gives up reserved clock width inside a narrow row', () => {
  render(
    <div style={{ width: 28 }}>
      <StatRow aria-label="Glance" stats={[{ label: 'Time', value: '0:05', tone: 'clock' }]} />
    </div>,
  );
  const row = screen.getByRole('group', { name: 'Glance' }).getBoundingClientRect();
  const clock = screen.getByText('0:05').getBoundingClientRect();
  expect(clock.left).toBeGreaterThanOrEqual(row.left);
  expect(clock.right).toBeLessThanOrEqual(row.right);
});

test('keeps an unbroken word inside a row narrower than it', () => {
  render(
    <div style={{ width: 120 }}>
      <StatRow aria-label="Glance" stats={[{ label: 'renderer.pipeline.composite.linearize', value: '7' }]} />
    </div>,
  );
  const row = screen.getByRole('group', { name: 'Glance' });
  expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
  expect(screen.getByText('renderer.pipeline.composite.linearize').getBoundingClientRect().width).toBeLessThanOrEqual(120);
});
