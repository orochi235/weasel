import '@weasel-js/theme/tokens.css';
import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { Select } from '@weasel-js/ui/components/Select';
import listbox from './listbox.module.css';
import s from './Select.module.css';

afterEach(cleanup);

const labels = ['Alpha', 'Beta', 'Gamma', 'Delta'];
const at = (icon?: ReactNode) => (
  <div style={{ width: 160, margin: '300px 100px' }}>
    <Select aria-label="Letter" defaultSelectedKey="Gamma" options={labels.map((l) => ({ value: l, label: l, icon: l === 'Gamma' ? undefined : icon }))} />
  </div>
);

/** How far the selected row's text is from the trigger's value: down, then across. */
function apart(): [number, number] {
  const spot = (el: Element) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    const b = r.getBoundingClientRect();
    return [b.top + b.height / 2, b.left];
  };
  const shown = spot(document.querySelector(`.${s.value} .${listbox.optionText}, .${s.value} .${s.optionLabel}`)!);
  const row = spot(document.querySelector(`[data-selected] .${listbox.optionText}, [data-selected] .${s.optionLabel}`)!);
  return [Math.abs(row[0] - shown[0]), Math.abs(row[1] - shown[1])];
}

const together = () => waitFor(() => {
  const [down, across] = apart();
  expect(down).toBeLessThan(1);
  expect(across).toBeLessThan(1);
});

test('an open list stays on its trigger as its rows grow with nothing rendered, as a font loading makes them', async () => {
  render(at());
  await userEvent.click(screen.getByRole('button'));
  await screen.findByRole('listbox');
  await together();
  const sheet = document.createElement('style');
  sheet.textContent = '[role=option] { padding-block: 12px !important; }';
  document.head.append(sheet);
  try {
    expect(apart()[0]).toBeGreaterThan(5);
    await together();
  } finally {
    sheet.remove();
  }
  await together();
});

test('an open list stays on its trigger as icons come and go under the same labels', async () => {
  const { rerender } = render(at());
  await userEvent.click(screen.getByRole('button'));
  await screen.findByRole('listbox');
  await together();
  for (const width of [30, 0, 20, 0, 30, 0, 20]) {
    rerender(at(width ? <svg width={width} height={24} /> : undefined));
    await together();
  }
});
