import '@weasel-js/theme/tokens.css';
import { useState } from 'react';
import { cleanup, screen } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { openPrefsSync, type PrefGroup } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { PrefsForm, type PrefsLayout } from '@weasel-js/ui/components/Prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// Where a row's slots land, how a value set here is told from one that is not, and what gives up width first: layout and
// computed style, which jsdom has none of.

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
        on: { kind: 'boolean', name: 'On', description: '', default: true, scopes: BY },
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

const bold = (el: Element) => Number(getComputedStyle(el).fontWeight) >= 600;
const label = (row: HTMLElement) => row.querySelector('[data-property-row] > :first-child')!;
const dot = (row: HTMLElement) => getComputedStyle(row.querySelector('[data-property-row]')!, '::before').borderTopColor;

test('a value set here has a dot, a bold name, and a bold value, and one from elsewhere is muted, with nothing moved', () => {
  const { slot } = draw();
  const [own, from] = [slot('own'), slot('follows')];
  expect(dot(own)).not.toBe('rgba(0, 0, 0, 0)');
  expect(dot(from)).toBe('rgba(0, 0, 0, 0)');
  expect([bold(label(own)), bold(field('Own')), bold(label(from)), bold(field('Follows'))]).toEqual([true, true, false, false]);
  expect(getComputedStyle(field('Follows')).color).not.toBe(getComputedStyle(field('Own')).color);
  expect(box(label(from)).left).toBe(box(label(own)).left);
  expect(box(field('Follows')).left).toBe(box(field('Own')).left);
  expect(getComputedStyle(label(own)).textTransform).toBe('none');
});

test.each(['ltr', 'rtl'])('the reset is right after the control in %s, and the note after that, on one line', (dir) => {
  const { slot, note } = draw({ dir });
  const reset = box(slot('own').querySelector('[aria-label^="Follow"]')!);
  const [said, control] = [box(note('own')), box(field('Own'))];
  const after = (one: DOMRect, other: DOMRect) => (dir === 'ltr' ? one.left - other.right : other.left - one.right);
  expect(after(reset, control)).toBeGreaterThanOrEqual(0);
  expect(after(reset, control)).toBeLessThan(12);
  expect(after(said, reset)).toBeGreaterThanOrEqual(0);
  expect(after(said, reset)).toBeLessThan(16);
  expect(Math.abs((said.top + said.bottom) / 2 - (control.top + control.bottom) / 2)).toBeLessThan(3);
  // A row with no reset keeps the slot, so the notes of both start together.
  const edge = dir === 'ltr' ? 'left' : 'right';
  expect(box(note('follows'))[edge]).toBeCloseTo(said[edge], 0);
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

test('a checkbox stands on the controls’ edge beside its label, its note in line with a number’s', () => {
  const { slot, note } = draw();
  const [check, name] = [box(screen.getByRole('checkbox', { name: 'On' }).closest('[data-field]')!), box(label(slot('on')))];
  expect(check.left).toBeCloseTo(box(field('Own').closest('[data-field]')!).left, 0);
  expect(Math.abs((check.top + check.bottom) / 2 - (name.top + name.bottom) / 2)).toBeLessThan(3);
  expect(box(note('on')).left).toBeCloseTo(box(note('follows')).left, 0);
});

test('a value of several parts has its note on the line of its name, and its parts under that from the controls’ edge', () => {
  const { slot, note } = draw();
  const edge = box(field('Own').closest('[data-field]')!).left;
  for (const path of ['items', 'size']) {
    const [name, said] = [box(label(slot(path))), box(note(path))];
    expect(said.left).toBeCloseTo(box(note('follows')).left, 0);
    expect(Math.abs((said.top + said.bottom) / 2 - (name.top + name.bottom) / 2)).toBeLessThan(4);
    const parts = box(slot(path).querySelector('[data-field]')!);
    expect(parts.left).toBeCloseTo(edge, 0);
    expect(parts.top).toBeGreaterThanOrEqual(Math.max(name.bottom, said.bottom) - 1);
    expect(parts.right).toBeLessThanOrEqual(box(slot(path)).right + 1);
  }
});

test('a split row’s values are under it, their controls on its control’s edge', () => {
  const { slot } = draw();
  const body = box(screen.getByRole('group', { name: 'Split by Mode' }));
  expect(body.top).toBeGreaterThanOrEqual(box(slot('split').querySelector('[data-field]')!).bottom - 1);
  const [row, inner] = [...slot('split').querySelectorAll('[data-field]')].map((el) => box(el).left);
  expect(inner).toBeCloseTo(row!, 0);
});

test.each(['columns', 'list', 'rail'] as const)('the controls of a scoped form line up in the %s layout', (layout) => {
  const { slot } = draw({ layout, width: 640 });
  expect(box(field('Follows')).left).toBe(box(field('Own')).left);
  expect(box(field('Follows')).right).toBe(box(field('Own')).right);
  expect(slot('own').scrollWidth).toBeLessThanOrEqual(slot('own').clientWidth + 1);
});
