import '@weasel-js/theme/tokens.css';
import './Stoat.css';
import { useState } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { asNodeId, type PlacedPage } from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import { ID, createFirstScene } from './document';
import { SelectionList, listedOf } from './SelectionList';

afterEach(cleanup);

const LONG = 'A page title written out at length, much wider than the sidebar can show';

/** The Boxes list at the sidebar's least width, 240px, its first page titled `title`, and Start labeled `label`. */
function List({ title, label }: { title: string; label?: string }) {
  const [scene] = useState(() => {
    const made = createFirstScene();
    const labelId = asNodeId(`${ID.start}-label`);
    const data = made.get(labelId)?.data;
    if (label !== undefined && data?.role === 'label') made.update(labelId, { data: { ...data, text: label } });
    return made;
  });
  const selection = useSelection({ scene, mode: 'multiple', order: () => listedOf(scene).map((n) => n.id) });
  const pages = [{ id: 'page-1', index: 0, x: 0, y: 0, width: 600, height: 300, name: title }] as unknown as PlacedPage[];
  return <div style={{ width: 240 }}><SelectionList scene={scene} selection={selection} pages={pages} /></div>;
}

/** Start's row: its whole width, and its name and page fields. */
function startRow(view: ReturnType<typeof render>) {
  const name = [...view.container.querySelectorAll<HTMLElement>('.stoat-list-name')].find((el) => el.textContent?.startsWith('Start'))!;
  const row = name.closest<HTMLElement>('.stoat-list-row')!;
  return { row, name, page: row.querySelector<HTMLElement>('.stoat-list-page')! };
}

it.each([
  ['a long page title', undefined],
  ['a long page title and a long name', 'Start, with a label far longer than the row it is listed in'],
])('cuts %s short, leaving each field room to read', (_, label) => {
  const view = render(<List title={LONG} label={label} />);
  const { row, name, page } = startRow(view);
  const rowWidth = row.getBoundingClientRect().width;
  expect(page.getBoundingClientRect().width).toBeLessThanOrEqual(rowWidth / 2 + 1);
  expect(page.scrollWidth).toBeGreaterThan(page.clientWidth);
  expect(getComputedStyle(page).textOverflow).toBe('ellipsis');
  // A short name shows whole; a long one keeps a share of the row rather than giving it all to the page.
  if (label === undefined) expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
  else expect(name.getBoundingClientRect().width).toBeGreaterThan(rowWidth / 4);
});
