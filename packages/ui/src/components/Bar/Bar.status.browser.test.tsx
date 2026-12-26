import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Bar } from '@weasel-js/ui/components/Bar';

// Borders and overflow are computed style, which jsdom's class proxy cannot show.

afterEach(cleanup);

test('a divided strip draws a hairline between neighbors, and none across a spacer', () => {
  const { container } = render(
    <Bar framed="status" divided>
      <Bar.Readout>A</Bar.Readout>
      <Bar.Readout>B</Bar.Readout>
      <Bar.Spacer />
      <Bar.Readout>C</Bar.Readout>
    </Bar>,
  );
  const rules = container.querySelectorAll<HTMLElement>('[role="separator"]');
  expect(rules).toHaveLength(1);
  expect(rules[0]!.getBoundingClientRect().width).toBe(1);
});

test('a status strip too narrow for its readouts clips them rather than spilling past its edge', () => {
  const { container } = render(
    <div className="host">
      <Bar framed="status">
        {Array.from({ length: 12 }, (_, i) => (
          <Bar.Readout key={i}>{`readout number ${i}`}</Bar.Readout>
        ))}
      </Bar>
    </div>,
  );
  const host = container.querySelector<HTMLElement>('.host') as HTMLElement;
  host.style.width = '200px';
  const bar = container.querySelector('footer') as HTMLElement;
  expect(bar.scrollWidth).toBeGreaterThan(bar.clientWidth);
  // What lies past the edge is hidden, not painted over whatever is beside the bar.
  expect(getComputedStyle(bar).overflowX).toBe('hidden');
  expect(bar.getBoundingClientRect().width).toBeLessThanOrEqual(200);
});

test('a titled readout shows the help cursor, and a plain one does not', () => {
  render(
    <Bar framed="status">
      <Bar.Readout>plain</Bar.Readout>
      <Bar.Readout title="full detail">short</Bar.Readout>
    </Bar>,
  );
  expect(getComputedStyle(screen.getByText('short')).cursor).toBe('help');
  expect(getComputedStyle(screen.getByText('plain')).cursor).not.toBe('help');
});

test('a divided strip with a menu, squeezed and given its whole length back, holds every readout again', async () => {
  const room = document.createElement('div');
  room.style.width = '1000px';
  document.body.append(room);
  try {
    const { container } = render(
      <Bar framed="status" divided overflow="menu">
        <Bar.Readout>first readout</Bar.Readout>
        <Bar.Readout>second readout</Bar.Readout>
      </Bar>,
      { container: room },
    );
    const bar = container.querySelector('footer') as HTMLElement;
    const shown = () => bar.querySelectorAll(':scope > [data-bar-item]:not([role="separator"])').length;
    await expect.poll(shown).toBe(2);
    const whole = bar.getBoundingClientRect().width;
    room.style.width = `${Math.floor(whole - 20)}px`;
    await expect.poll(shown).toBeLessThan(2);
    room.style.width = `${Math.ceil(whole)}px`;
    await expect.poll(shown).toBe(2);
  } finally {
    room.remove();
  }
});
