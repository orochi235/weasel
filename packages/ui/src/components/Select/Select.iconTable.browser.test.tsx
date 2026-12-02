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
