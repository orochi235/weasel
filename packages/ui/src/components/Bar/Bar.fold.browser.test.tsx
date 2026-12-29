import '@weasel-js/theme/tokens.css';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { arcShape } from '@weasel-js/geom';
import { Along } from '@weasel-js/ui/components/Along';
import { Bar } from '@weasel-js/ui/components/Bar';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// What folds into the More menu follows from each cell's laid-out length, which jsdom has none of.

afterEach(cleanup);

const LINE = 230;
const down = { height: LINE, width: 200 };
const HOSTS: [string, (bar: (orientation?: 'vertical') => ReactNode) => ReactElement][] = [
  ['straight', (bar) => <div style={{ width: LINE }}>{bar()}</div>],
  ['vertical', (bar) => <div style={down}>{bar('vertical')}</div>],
  ['curved', (bar) => (
    <div style={{ position: 'relative', width: 500, height: 500 }}>
      <Along shape={arcShape({ center: { x: 250, y: 250 }, radius: 200, start: 0, end: (LINE / 200) * (180 / Math.PI) })}>{bar()}</Along>
    </div>
  )],
];

const box = (key: string, length: number) => <button key={key} type="button" style={{ boxSizing: 'border-box', width: length, height: length, padding: 0 }}>{key}</button>;
// Too long to share the line with a, b and the More button, 24 px on every bar, give or take a curved run's slack.
const field = <input key="field" aria-label="field" style={{ boxSizing: 'border-box', width: 100, height: 100 }} />;
const tools = () => screen.getByRole('toolbar', { name: 'Tools' });
const onLine = () => within(tools()).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
const frames = async (n = 3) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)); };

describe.each(HOSTS)('a %s bar', (_, host) => {
  const draw = (cells: ReactNode) => host((orientation) => <Bar label="Tools" overflow="menu" {...(orientation ? { orientation } : {})}>{cells}</Bar>);

  it('takes a folded cell back once its content is short enough for the line', async () => {
    const { rerender } = renderWithIcons(draw([box('a', 50), box('b', 50), box('c', 220)]));
    await expect.poll(onLine).toEqual(['a', 'b', 'More']);
    rerender(draw([box('a', 50), box('b', 50), box('c', 50)]));
    await expect.poll(onLine).toEqual(['a', 'b', 'c']);
  });

  it.each([['ahead of', 1], ['after', 4]])('keeps the open menu’s controls, focus and typing included, as a cell joins %s the fold', async (_where, at) => {
    const cells = [box('a', 50), box('b', 50), field, box('c', 90)];
    const { rerender } = renderWithIcons(draw(cells));
    await expect.poll(onLine).toEqual(['a', 'b', 'More']);
    await userEvent.click(within(tools()).getByRole('button', { name: 'More' }));
    const input = await screen.findByRole('textbox', { name: 'field' });
    await userEvent.type(input, 'half');
    rerender(draw([...cells.slice(0, at), box('new', 20), ...cells.slice(at)]));
    await frames();
    expect(screen.getByRole('textbox', { name: 'field' })).toBe(input);
    expect(input).toHaveFocus();
    expect(input).toHaveValue('half');
    expect(document.querySelector('[data-bar-lane]')).toBeNull();
  });
});

it('moves focus between a folding cell and More when the bar resizes', async () => {
  renderWithIcons(<div data-room style={{ width: 240 }}><Bar label="Tools" overflow="menu">
    {box('a', 60)}{box('b', 60)}{box('c', 60)}
  </Bar></div>);
  const room = document.querySelector<HTMLElement>('[data-room]')!;
  const last = within(tools()).getByRole('button', { name: 'c' });
  last.focus();
  room.style.width = '155px';
  const more = await within(tools()).findByRole('button', { name: 'More' });
  await expect.poll(() => document.activeElement).toBe(more);
  room.style.width = '240px';
  await expect.poll(() => document.activeElement).toBe(last);
});

it('remeasures a cell that shrinks on its own in the closed measurement lane', async () => {
  const { container } = renderWithIcons(<div style={{ width: 240 }}><Bar label="Tools" overflow="menu">
    {box('a', 60)}{box('b', 60)}{box('c', 60)}
  </Bar></div>);
  const room = container.firstElementChild as HTMLElement;
  const last = within(tools()).getByRole('button', { name: 'c' });
  room.style.width = '155px';
  await expect.poll(onLine).toEqual(['a', 'b', 'More']);
  last.style.width = '20px';
  await expect.poll(onLine).toEqual(['a', 'b', 'c']);
});

it('gives its lane no room and nothing to reach', async () => {
  const { container } = renderWithIcons(<div style={{ width: 120, overflow: 'auto' }}><Bar label="Tools" overflow="menu" roving>{[box('a', 50), box('b', 50), box('c', 300)]}</Bar></div>);
  await expect.poll(onLine).toContain('More');
  const host = container.firstElementChild!;
  expect([host.scrollWidth, host.scrollHeight]).toEqual([host.clientWidth, host.clientHeight]);
  within(tools()).getByRole('button', { name: 'a' }).focus();
  await userEvent.keyboard('{End}');
  expect(within(tools()).getByRole('button', { name: 'More' })).toHaveFocus();
});
