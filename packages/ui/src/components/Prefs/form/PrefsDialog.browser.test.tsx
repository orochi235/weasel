import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { PrefsDialog } from '@weasel-js/ui/components/Prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// The modal sets only `max-height`, so a percentage height inside it resolves
// against nothing; only real layout shows whether the pane is the box that scrolls.

afterEach(cleanup);

const rows = (prefix: string, n: number): Record<string, PrefLeaf> =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [
      `${prefix}${i}`,
      { kind: 'boolean', name: `${prefix} ${i}`, description: 'A setting.', default: false },
    ]),
  );

const SCHEMA: PrefGroup = {
  name: 'Preferences',
  children: {
    canvas: {
      name: 'Canvas',
      children: {
        grid: { name: 'Grid', children: rows('grid', 30) },
        snapping: { name: 'Snapping', children: rows('snap', 30) },
        export: { name: 'Export', children: rows('export', 30) },
      },
    },
  },
};

function pane(): HTMLElement {
  const title = screen.getByRole('heading', { level: 3, name: 'Canvas' });
  return title.parentElement!.parentElement!;
}

test('with no consumer height, the rail pane is capped by the modal and scrolls', () => {
  renderWithIcons(
    <PrefsDialog open onOpenChange={() => {}} schema={SCHEMA} values={{}} onChange={() => {}} layout="rail" />,
  );
  const el = pane();
  expect(el.clientHeight).toBeGreaterThan(0);
  expect(el.clientHeight).toBeLessThan(window.innerHeight);
  expect(el.scrollHeight).toBeGreaterThan(el.clientHeight);

  expect(el.scrollTop).toBe(0);
  el.scrollTop = 200;
  expect(el.scrollTop).toBe(200);
});

test('tall content grows the modal to its max-height, not only to the settled minimum', () => {
  renderWithIcons(
    <PrefsDialog open onOpenChange={() => {}} schema={SCHEMA} values={{}} onChange={() => {}} layout="rail" />,
  );
  const modal = screen.getByRole('dialog').parentElement!;
  // Pinned 10% down, the box keeps 16px clear below.
  expect(modal.clientHeight).toBeCloseTo(window.innerHeight * 0.9 - 16, -0.5);
});

test('the rail modal stays put as the reader moves to a page of another height', async () => {
  const schema: PrefGroup = {
    name: 'Preferences',
    children: {
      short: { name: 'Short', children: rows('short', 2) },
      tall: { name: 'Tall', children: rows('tall', 12) },
    },
  };
  renderWithIcons(
    <PrefsDialog open onOpenChange={() => {}} schema={schema} values={{}} onChange={() => {}} layout="rail" />,
  );
  const modal = screen.getByRole('dialog').parentElement!;
  const before = modal.getBoundingClientRect();
  expect(before.top).toBeCloseTo(window.innerHeight * 0.1, -0.5);
  await userEvent.click(screen.getByRole('button', { name: 'Tall' }));
  await userEvent.click(screen.getByRole('button', { name: 'Short' }));
  const after = modal.getBoundingClientRect();
  expect(after.top).toBe(before.top);
  expect(after.left).toBe(before.left);
});

test('a consumer height on the modal still decides the pane', () => {
  const sheet = document.createElement('style');
  sheet.textContent = '.consumer-height { block-size: 600px; }';
  document.head.append(sheet);
  try {
    renderWithIcons(
      <PrefsDialog
        open
        onOpenChange={() => {}}
        schema={SCHEMA}
        values={{}}
        onChange={() => {}}
        layout="rail"
        dialogClassName="consumer-height"
      />,
    );
    const modal = screen.getByRole('dialog').parentElement!;
    expect(modal.clientHeight).toBe(600);
    const el = pane();
    expect(el.getBoundingClientRect().bottom).toBeLessThanOrEqual(modal.getBoundingClientRect().bottom);
    expect(el.scrollHeight).toBeGreaterThan(el.clientHeight);
  } finally {
    sheet.remove();
  }
});

test.each([
  { inline: true, extra: true },
  { inline: true, extra: false },
  { inline: false, extra: true },
  { inline: false, extra: false },
])('uses the formatted title for the dialog name ($inline, $extra)', async ({ inline, extra }) => {
  renderWithIcons(<PrefsDialog open inline={inline} schema={SCHEMA} onChange={() => {}}
    title={<strong>Export settings</strong>} headerExtra={extra ? <button type="button">Show hidden</button> : undefined} />);
  expect(await screen.findByRole('dialog', { name: 'Export settings' })).toBeInTheDocument();
});
