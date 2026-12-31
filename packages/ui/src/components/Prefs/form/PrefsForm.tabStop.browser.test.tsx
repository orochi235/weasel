import '@weasel-js/theme/tokens.css';
import { useState, type KeyboardEvent } from 'react';
import { act, cleanup } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test, vi } from 'vitest';
import type { PrefGroup, PrefsStore } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createDomFocusScope } from '../../../createDomFocusScope';
import { OverlayPortalProvider } from '../../../overlays/portalHost';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsDialog, PrefsForm, type PrefsFormProps } from '../index';
import { layeredOf, leaf, number, root } from './scoped.fixture';

// Where Tab goes from the form's root, once the control that had focus went off or left: to the stop beside where the control
// stood, in the order of whatever holds the form. A real Tab, since a browser and a dialog's focus trap each move it their own way.

const CONTAINERS = ['a form alone on its page', 'a form under its filter field, alone', 'a form with stops around it', 'a modal PrefsDialog', 'a contained PrefsDialog'] as const;
const WAYS = ['locked', 'locked with every other row', 'disabled by the app', 'removed', 'one field of an object, disabled'] as const;
const ENDS = ['first', 'middle', 'last'] as const;
const KEYS = { Tab: '{Tab}', 'Shift+Tab': '{Shift>}{Tab}{/Shift}' } as const;
type Container = (typeof CONTAINERS)[number];
type Way = (typeof WAYS)[number];
type Key = keyof typeof KEYS;

const ROWS = ['one', 'two', 'three', 'four', 'five'];
const box = (name: string) => leaf('object', name, { a: 1, b: 2, c: 3 }, { children: { a: leaf('number', `${name} A`, 1), b: leaf('number', `${name} B`, 1), c: leaf('number', `${name} C`, 1) } });
const schemaOf = (paths: readonly string[], isBoxes: boolean): PrefGroup => root(Object.fromEntries(paths.map((path) => [path, isBoxes ? box(path) : number(path)])));

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('dir');
});

interface AppProps { store: PrefsStore<PrefGroup>; container: Container; picked: string[]; hears?: (e: KeyboardEvent) => void }
let give: (next: Partial<PrefsFormProps>) => void = () => {};

function App({ store, container, picked, hears }: AppProps) {
  const { form } = usePrefsState(store, { layer: 'user' });
  const [more, setMore] = useState<Partial<PrefsFormProps>>({});
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  give = setMore;
  const props: PrefsFormProps = { ...form, layout: 'list', filterable: container.includes('filter'), selected, onSelect: (path) => { picked.push(path); setSelected([path]); }, ...more };
  const dialog = <PrefsDialog {...props} open onOpenChange={() => {}} title="Prefs" />;
  if (container === 'a modal PrefsDialog') return dialog;
  if (container === 'a contained PrefsDialog') {
    return <><div ref={setHost}>{host && <OverlayPortalProvider container={host} contained>{dialog}</OverlayPortalProvider>}</div><button type="button">after</button></>;
  }
  const isAmid = container === 'a form with stops around it';
  return <div onKeyDown={hears}>{isAmid && <button type="button">before</button>}<PrefsForm {...props} />{isAmid && <button type="button">after</button>}</div>;
}

const formEl = (): HTMLElement => document.querySelector<HTMLElement>('[data-pref-form]')!;
const rowOf = (el: Element | null): string | null => el?.closest('[data-pref-leaf]')?.getAttribute('data-pref-path') ?? null;
const nameOf = (el: Element | null | undefined): string => (!el || el === document.body ? 'nothing' : el === formEl() ? 'the form' : el.getAttribute('aria-label') ?? (el.textContent || el.outerHTML.slice(0, 200)));

/** Puts focus in a row's control, or an object row's field, and takes the control away in `way`. */
async function take(container: Container, way: Way, end: (typeof ENDS)[number], hears?: AppProps['hears']) {
  const isBoxes = way === 'one field of an object, disabled';
  const store = layeredOf(schemaOf(ROWS, isBoxes));
  const picked: string[] = [];
  renderWithIcons(<App store={store} container={container} picked={picked} hears={hears} />);
  await vi.waitFor(() => expect(formEl()).not.toBeNull());
  const holder = document.querySelector<HTMLElement>('[role="dialog"]');
  if (holder) await vi.waitFor(() => expect(holder.contains(document.activeElement)).toBe(true));
  const orderNow = () => createDomFocusScope(holder ?? document.body).tabOrder();

  const inRows = orderNow().filter((el) => formEl().contains(el) && rowOf(el) !== null);
  const el = inRows[{ first: 0, middle: Math.floor(inRows.length / 2), last: inRows.length - 1 }[end]]!;
  const path = rowOf(el)!;
  act(() => el.focus());
  const order = orderNow();
  act(() => {
    if (way === 'locked') store.lock(path, { layer: 'project' });
    else if (way === 'locked with every other row') store.lock(ROWS, { layer: 'project' });
    else if (way === 'removed') give({ schema: schemaOf(ROWS.filter((each) => each !== path), false) });
    else give({ disabledPaths: new Set([isBoxes ? `${path}.${'abc'[inRows.indexOf(el) % 3]!}` : path]) });
  });
  expect(document.activeElement).toBe(formEl());

  /** The stop beside where the control stood, in the container's own order; a dialog's goes round, and a page's ends. */
  const beside = (key: Key): HTMLElement | undefined => {
    const [at, still] = [order.indexOf(el), new Set(orderNow())];
    const [on, round] = [order.slice(at + 1), order.slice(0, at)];
    const ahead = key === 'Tab' ? [...on, ...(holder ? round : [])] : [...round.reverse(), ...(holder ? on.reverse() : [])];
    return ahead.find((each) => still.has(each));
  };
  return { path, picked, beside };
}

const cases = (['ltr', 'rtl'] as const).flatMap((dir) => CONTAINERS.flatMap((container) => WAYS.flatMap((way) => ENDS.flatMap((end) =>
  (Object.keys(KEYS) as Key[]).map((key) => ({ dir, container, way, end, key })))))).filter(({ dir, way, end }) => dir === 'ltr' || (end === 'middle' && way !== 'locked with every other row'));

test.each(cases)('$dir, $container, the $end control $way: $key', async ({ dir, container, way, end, key }) => {
  document.documentElement.dir = dir;
  const { path, picked, beside } = await take(container, way, end);
  const [wanted, drawn] = [beside(key), formEl().querySelectorAll('*').length];
  picked.length = 0;
  await userEvent.keyboard(KEYS[key]);
  await act(async () => { await new Promise((done) => { setTimeout(done, 20); }); });
  if (wanted) expect(nameOf(document.activeElement)).toBe(nameOf(wanted));
  else expect(formEl().contains(document.activeElement), nameOf(document.activeElement)).toBe(false);
  const row = rowOf(wanted ?? null);
  expect(picked).toEqual(row === null || row === path ? [] : [row]);
  expect(formEl().querySelectorAll('*')).toHaveLength(drawn);
});

test('Tab goes on from beside a row drawn again as another element since', async () => {
  const { path } = await take('a form with stops around it', 'removed', 'middle');
  const rest = ROWS.filter((each) => each !== path);
  act(() => give({ schema: schemaOf(rest.slice(-1), false) }));
  act(() => give({ schema: schemaOf(rest, false) }));
  await userEvent.keyboard(KEYS.Tab);
  await vi.waitFor(() => expect(rowOf(document.activeElement)).toBe(ROWS[ROWS.indexOf(path) + 1]));
});

test('a Tab that something else takes leaves focus on the form, and the next one goes on from the same place', async () => {
  let isTaken = true;
  const { picked, beside } = await take('a form with stops around it', 'locked', 'middle', (e) => { if (isTaken) e.preventDefault(); });
  const wanted = beside('Tab');
  picked.length = 0;
  await userEvent.keyboard(KEYS.Tab);
  await vi.waitFor(() => expect(document.activeElement).toBe(formEl()));
  expect(picked).toEqual([]);
  isTaken = false;
  await userEvent.keyboard(KEYS.Tab);
  expect(document.activeElement).toBe(wanted);
});
