import '@weasel-js/theme/tokens.css';
import { useState } from 'react';
import { cleanup, screen } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { openPrefsSync, type PrefGroup } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { PrefsDialog, PrefsForm, type PrefsLayout } from '@weasel-js/ui/components/Prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// Where the note and the mark land, and what gives up width first: layout and generated content, which jsdom has none of.

afterEach(cleanup);

const BY = [{ selector: 'place' }];
const SCHEMA: PrefGroup = {
  name: 'Gates',
  admits: ['place'],
  children: {
    g: {
      name: 'Gate',
      children: {
        own: { kind: 'number', name: 'Own', description: '', default: 1, scopes: BY },
        follows: { kind: 'number', name: 'Follows', description: '', default: 1, scopes: BY },
        items: { kind: 'list', name: 'Items', description: '', default: [1, 2], item: { kind: 'number', name: 'Item', description: '', default: 1 }, scopes: BY },
        size: { kind: 'object', name: 'Size', description: '', default: { w: 1 }, children: { w: { kind: 'number', name: 'Width', description: '', default: 1 } }, scopes: BY },
        split: { kind: 'number', name: 'Split', description: '', default: 1, scopes: [{ selector: 'place' }, { selector: 'mode' }] },
      },
    },
    mode: { kind: 'enum', name: 'Mode', description: '', default: 'dark', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }] },
  },
};
const LONG = 'a place whose name runs on well past the end of any row that has a control in it';

function draw({ width = 460, dir = 'ltr', names = {}, layout = 'list' }: { width?: number; dir?: string; names?: Record<string, string>; layout?: PrefsLayout } = {}) {
  const store = openPrefsSync(SCHEMA, {
    storage: createMemoryAdapter(new Map([['g.own', { $by: 'place', $in: { here: 5, up: 3 } }], ['g.follows', { $by: 'place', $in: { up: 3 } }], ['g.split', { $by: 'place', $in: { here: { $by: 'mode', $in: { dark: 3 } } } }]])),
    prefix: '', lineage: { place: (id) => (id === 'here' ? 'up' : undefined) },
  });
  let rename: (next: Record<string, string>) => void = () => {};
  function App() {
    const [said, setSaid] = useState(names);
    rename = setSaid;
    const { form } = usePrefsState(store, { scope: { selector: 'place', option: 'here', label: (id) => said[id] ?? id } });
    return <div dir={dir} style={{ inlineSize: width }}><PrefsForm {...form} layout={layout} defaultSplitOpen={['g.split']} onScopeChange={() => {}} /></div>;
  }
  const { container } = renderWithIcons(<App />);
  const slot = (path: string) => container.querySelector<HTMLElement>(`[data-pref-path="g.${path}"]`)!;
  return { slot, note: (path: string) => slot(path).querySelector<HTMLElement>('[data-pref-note]')!, rename: (next: Record<string, string>) => rename(next) };
}
const box = (el: Element) => el.getBoundingClientRect();
const field = (name: string) => screen.getByRole('spinbutton', { name });

test('a following row is dashed and an own row is not, which moves neither its label nor its control', () => {
  const { slot } = draw();
  const mark = getComputedStyle(slot('follows'), '::before');
  expect([mark.content, mark.borderInlineStartStyle, mark.borderInlineStartWidth]).toEqual(['""', 'dashed', '2px']);
  expect(getComputedStyle(slot('own'), '::before').content).toBe('none');
  expect(box(slot('follows')).left).toBe(box(slot('own')).left);
  expect(box(field('Follows')).left).toBe(box(field('Own')).left);
});

test.each(['ltr', 'rtl'])('the note sits at the row’s inline end in %s, after the control and on its line', (dir) => {
  const { slot, note } = draw({ dir });
  const [row, said, control] = [box(slot('follows')), box(note('follows')), box(field('Follows'))];
  if (dir === 'ltr') {
    expect(said.left).toBeGreaterThanOrEqual(control.right);
    expect(said.right).toBeCloseTo(row.right, 0);
  } else {
    expect(said.right).toBeLessThanOrEqual(control.left);
    expect(said.left).toBeCloseTo(row.left, 0);
  }
  expect(said.top).toBeLessThan(control.bottom);
  expect(said.bottom).toBeGreaterThan(control.top);
});

test('a long note truncates before the control shrinks, and its whole text is in a tooltip', async () => {
  const { note, rename } = draw({ names: { up: 'up' } });
  const before = box(field('Follows')).width;
  expect(note('follows').scrollWidth).toBeLessThanOrEqual(note('follows').clientWidth);
  rename({ up: LONG });
  await expect.poll(() => note('follows').textContent).toBe(`from ${LONG}`);
  expect(box(field('Follows')).width).toBe(before);
  expect(note('follows').scrollWidth).toBeGreaterThan(note('follows').clientWidth);
  expect(getComputedStyle(note('follows')).textOverflow).toBe('ellipsis');
  await userEvent.hover(note('follows'));
  await expect.poll(() => note('follows').title).toBe(`from ${LONG}`);
});

test('a note with too little room beside the control takes a line of its own under it', () => {
  const { slot, note } = draw({ width: 250, names: { up: LONG } });
  expect(box(note('follows')).top).toBeGreaterThanOrEqual(box(field('Follows')).bottom - 1);
  expect(box(note('follows')).right).toBeLessThanOrEqual(box(slot('follows')).right + 1);
});

test('a note goes under a control that has the row’s whole width, and a split row’s values under both', () => {
  const { slot, note } = draw();
  for (const path of ['items', 'size']) {
    const [row, said] = [box(slot(path)), box(note(path))];
    for (const each of slot(path).querySelectorAll('[role="spinbutton"]')) expect(box(each).bottom).toBeLessThanOrEqual(said.top + 1);
    expect(said.right).toBeLessThanOrEqual(row.right + 1);
  }
  const body = box(screen.getByRole('group', { name: 'Split by Mode' }));
  expect(body.width).toBeGreaterThan(box(slot('split')).width * 0.9);
  expect(body.top).toBeGreaterThanOrEqual(box(field('Split')).bottom - 1);
});

test.each(['columns', 'list', 'rail'] as const)('the controls of a scoped form line up in the %s layout', (layout) => {
  const { slot } = draw({ layout, width: 640 });
  expect(box(field('Follows')).left).toBe(box(field('Own')).left);
  expect(box(field('Follows')).right).toBe(box(field('Own')).right);
  expect(slot('own').scrollWidth).toBeLessThanOrEqual(slot('own').clientWidth + 1);
});

test.each([['columns', false], ['list', false], ['rail', false], ['columns', true], ['list', true], ['rail', true]] as const)(
  'nothing cuts off the mark of a loose row in the %s layout (in a dialog: %s)', (layout, inDialog) => {
    const loose: PrefGroup = { name: 'Loose', admits: ['place'], children: { a: { kind: 'number', name: 'A', description: '', default: 1, scopes: BY } } };
    const store = openPrefsSync(loose, { storage: createMemoryAdapter(), prefix: '' });
    const Form = inDialog ? PrefsDialog : PrefsForm;
    function App() {
      const { form } = usePrefsState(store, { scope: { selector: 'place', option: 'here' } });
      return <div style={{ inlineSize: 600 }}><Form {...form} layout={layout} {...(inDialog ? { inline: true } : {})} /></div>;
    }
    const { container } = renderWithIcons(<App />);
    const row = container.querySelector<HTMLElement>('[data-pref-follows]')!;
    const start = box(row).left - 6;
    for (let el = row.parentElement; el && el !== document.body; el = el.parentElement) {
      if (getComputedStyle(el).overflowX !== 'visible') expect(box(el).left + el.clientLeft).toBeLessThanOrEqual(start);
    }
  });
