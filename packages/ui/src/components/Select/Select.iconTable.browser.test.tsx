import '@weasel-js/theme/tokens.css';
import type { CSSProperties } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { Select } from '@weasel-js/ui/components/Select';
import listbox from './listbox.module.css';
import s from './Select.module.css';

afterEach(cleanup);

const glyph = <svg width={30} height={10} />;
const left = (el: Element) => el.getBoundingClientRect().left;

test("a list holding icons lines its icons and labels up in two columns, over an end-set trigger's own", async () => {
  const { container } = render(
    <div style={{ '--wzl-select-align': 'end', width: 200, margin: '100px 60px' } as CSSProperties}>
      <Select
        aria-label="Ramp"
        defaultSelectedKey="a"
        options={[
          { value: 'a', label: 'A long label', icon: glyph },
          { value: 'b', label: 'Short', icon: glyph },
          { value: 'c', label: 'Bare' },
          { title: 'More', options: [{ value: 'd', label: 'Described', icon: glyph, description: 'Under it' }] },
        ]}
      />
    </div>,
  );
  const shown = left(container.querySelector(`.${s.value} .${listbox.optionIcon}`)!);
  await userEvent.click(screen.getByRole('button'));
  const list = await screen.findByRole('listbox');
  const icons = [...list.querySelectorAll(`.${listbox.optionIcon}`)].map(left);
  const texts = [...list.querySelectorAll(`.${listbox.optionText}`)].map(left);
  expect(icons).toHaveLength(3);
  expect(texts).toHaveLength(4);
  for (const x of icons) expect(x).toBeCloseTo(icons[0], 0);
  for (const x of texts) expect(x).toBeCloseTo(texts[0], 0);
  expect(left(list.querySelector(`.${listbox.note}`)!)).toBeCloseTo(texts[0], 0);
  expect(Math.abs(icons[0] - shown)).toBeLessThan(1);
});

test("an over list holding icons of different widths lands the selected row's icon and label on the trigger's", async () => {
  const { container } = render(
    <div style={{ width: 200, margin: '100px 60px' }}>
      <Select
        aria-label="Shape"
        defaultSelectedKey="narrow"
        options={[
          { value: 'narrow', label: 'Narrow', icon: <svg width={12} height={10} /> },
          { value: 'wide', label: 'Wide', icon: <svg width={32} height={10} /> },
        ]}
      />
    </div>,
  );
  const value = container.querySelector(`.${s.value}`)!;
  const shownIcon = value.querySelector(`.${listbox.optionIcon} svg`)!.getBoundingClientRect();
  const shownText = left(value.querySelector(`.${listbox.optionText}`)!);
  await userEvent.click(screen.getByRole('button'));
  const row = await screen.findByRole('option', { name: 'Narrow' });
  const icon = row.querySelector(`.${listbox.optionIcon} svg`)!.getBoundingClientRect();
  expect(left(row.querySelector(`.${listbox.optionText}`)!)).toBeCloseTo(shownText, 0);
  expect(icon.left).toBeCloseTo(shownIcon.left, 0);
  expect(icon.right).toBeCloseTo(shownIcon.right, 0);
});

test.each([
  ['a right-to-left trigger under a left-to-right host', 'rtl', 'ltr'],
  ['a left-to-right trigger under a right-to-left host', 'ltr', 'rtl'],
] as const)('an over list lands its icon and label on both of the value\'s for %s', async (_, own, host) => {
  const portal = document.createElement('div');
  portal.dir = host;
  document.body.append(portal);
  const { container } = render(
    <div dir={own} style={{ width: 200, margin: '100px' }}>
      <Select
        aria-label="Shape"
        defaultSelectedKey="narrow"
        portalContainer={portal}
        options={[
          { value: 'narrow', label: 'Narrow', icon: <svg width={12} height={10} /> },
          { value: 'wide', label: 'Much wider', icon: <svg width={32} height={10} /> },
        ]}
      />
    </div>,
  );
  const value = container.querySelector(`.${s.value}`)!;
  const iconIn = (el: Element) => left(el.querySelector(`.${listbox.optionIcon} svg`)!);
  // The label's own text, since its cell in the list is as wide as the widest label.
  const textIn = (el: Element) => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector(`.${listbox.optionText}`)!);
    return range.getBoundingClientRect().left;
  };
  const shown = [iconIn(value), textIn(value)];
  await userEvent.click(screen.getByRole('button'));
  const row = await screen.findByRole('option', { name: 'Narrow' });
  expect(Math.abs(iconIn(row) - shown[0])).toBeLessThan(1);
  expect(Math.abs(textIn(row) - shown[1])).toBeLessThan(1);
  portal.remove();
});
