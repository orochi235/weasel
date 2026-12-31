import '@weasel-js/theme/tokens.css';
import { useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { act, cleanup } from '@testing-library/react';
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test, vi } from 'vitest';
import type { PrefGroup, PrefsStore } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createDomFocusScope } from '../../../createDomFocusScope';
import { OverlayPortalProvider } from '../../../overlays/portalHost';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsDialog, PrefsForm, type PrefsFormProps } from '../index';
import { layeredOf, number, root } from './scoped.fixture';

// Where Tab goes from the form's root when the app changes the form while that same key is handled. The app's `onKeyDown` is
// around the form, so it hears the key after the form has. A real Tab, moved by the browser or by the dialog around the form.

const CONTAINERS = ['a page', 'a modal PrefsDialog', 'a contained PrefsDialog'] as const;
const ENDS = { first: 'a.one', middle: 'b.three', last: 'c.six' } as const;
const KEYS = { Tab: '{Tab}', 'Shift+Tab': '{Shift>}{Tab}{/Shift}' } as const;
type Container = (typeof CONTAINERS)[number];
type Key = keyof typeof KEYS;
/** What the form is given next, or `null` to take it off the page. */
type Step = Partial<PrefsFormProps> | null;

const GROUPS = { a: ['one', 'two'], b: ['three', 'four'], c: ['five', 'six'] };
/** Three groups of two rows, less the groups and the rows named. */
const schemaOf = (...less: string[]): PrefGroup => root(Object.fromEntries(Object.entries(GROUPS).filter(([group]) => !less.includes(group)).map(([group, rows]) =>
  [group, { name: group.toUpperCase(), children: Object.fromEntries(rows.filter((row) => !less.includes(`${group}.${row}`)).map((row) => [row, number(row)])) }])));
const groupOf = (path: string): string => path.split('.')[0]!;

/** What the app does on the key, in turn; every step but the last is drawn before the next. */
const CHANGES: Record<string, (path: string) => Step[]> = {
  'its row leaves': (path) => [{ schema: schemaOf(path) }],
  'its group leaves': (path) => [{ schema: schemaOf(groupOf(path)) }],
  'the layout changes': () => [{ layout: 'columns' }],
  'its row leaves and comes back': (path) => [{ schema: schemaOf(path) }, {}],
  'its row leaves, and then its group': (path) => [{ schema: schemaOf(path) }, { schema: schemaOf(groupOf(path)) }],
};
/** Changes after which the form has no say in where focus is: it must only leave nothing behind. */
const ENDINGS: Record<string, Step> = { 'the form is given no layer': { layer: undefined }, 'the form leaves the page': null };

const thrown: unknown[] = [];
window.addEventListener('error', (e) => { thrown.push(e.error ?? e.message); });

afterEach(() => {
  cleanup();
  thrown.length = 0;
});

interface Hears { first: (e: KeyboardEvent) => void; then: (e: KeyboardEvent) => void }
interface AppProps { store: PrefsStore<PrefGroup>; container: Container; picked: string[]; hears: Hears }
let give: (next: Step) => void = () => {};

function App({ store, container, picked, hears }: AppProps) {
  const { form } = usePrefsState(store, { layer: 'user' });
  const [more, setMore] = useState<Step>({});
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  give = setMore;
  const props: PrefsFormProps = { ...form, layout: 'list', selected, onSelect: (path) => { picked.push(path); setSelected([path]); }, ...more };
  const dialog = more && <PrefsDialog {...props} open onOpenChange={() => {}} title="Prefs" />;
  return (
    <div onKeyDownCapture={(e) => hears.first(e)} onKeyDown={(e) => hears.then(e)}>
      <button type="button">before</button>
      {container === 'a page' && more && <PrefsForm {...props} />}
      {container === 'a modal PrefsDialog' && dialog}
      <div ref={setHost}>{container === 'a contained PrefsDialog' && host && <OverlayPortalProvider container={host} contained>{dialog}</OverlayPortalProvider>}</div>
      <button type="button">after</button>
    </div>
  );
}

const formEl = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-pref-form]');
const rowOf = (el: Element | null): string | null => el?.closest('[data-pref-leaf]')?.getAttribute('data-pref-path') ?? null;
/** A stop by its row's path and its label, which a row drawn anew keeps. */
const nameOf = (el: Element | null): string => {
  if (!el || el === document.body) return 'nothing';
  return el === formEl() ? 'the form' : `${rowOf(el) ?? 'no row'}: ${el.getAttribute('aria-label') ?? el.textContent}`;
};
/** The stops of whatever holds the form, in its own order. */
const stopsNow = (): string[] => createDomFocusScope(document.querySelector<HTMLElement>('[role="dialog"]') ?? document.body).tabOrder().map(nameOf);
const emptySpans = (): number => document.querySelectorAll('span[tabindex="-1"]:empty').length;
const settle = () => act(async () => { await new Promise((done) => { setTimeout(done, 20); }); });

/** Draws the form, puts focus in the control of the row at `path`, and locks the row, so the form's root takes the focus. */
async function take(container: Container, path: string, key: Key) {
  const store = layeredOf(schemaOf());
  const picked: string[] = [];
  const hears: Hears = { first: () => {}, then: () => {} };
  renderWithIcons(<App store={store} container={container} picked={picked} hears={hears} />);
  await vi.waitFor(() => expect(formEl()).not.toBeNull());
  const holder = document.querySelector<HTMLElement>('[role="dialog"]');
  if (holder) await vi.waitFor(() => expect(holder.contains(document.activeElement)).toBe(true));
  const el = formEl()!.querySelector<HTMLElement>(`[data-pref-path="${path}"] input`)!;
  act(() => el.focus());
  const stops = stopsNow();
  expect(new Set(stops).size).toBe(stops.length);
  act(() => { store.lock(path, { layer: 'project' }); });
  expect(document.activeElement).toBe(formEl());
  // From where the control stood, in the order of the key; a dialog's stops go round, and a page's end.
  const at = stops.indexOf(nameOf(el));
  const [on, back] = [stops.slice(at + 1), stops.slice(0, at)];
  const ahead = key === 'Tab' ? [...on, ...(holder ? back : [])] : [...back.reverse(), ...(holder ? on.reverse() : [])];
  return { picked, hears, ahead, spans: emptySpans() };
}

/** Has the app make `steps` on the next Tab, and keep the key from whatever would move focus where `isKept`. */
function onTab(hears: Hears, steps: Step[], isKept: boolean): void {
  let isDone = false;
  hears.first = (e) => { if (isKept && !isDone && e.key === 'Tab') e.preventDefault(); };
  hears.then = (e) => {
    if (isDone || e.key !== 'Tab') return;
    isDone = true;
    steps.forEach((step, i) => (i < steps.length - 1 ? flushSync(() => give(step)) : give(step)));
    // A modal's focus trap hears the key on the document, whether or not its default was prevented.
    if (isKept) e.stopPropagation();
  };
}

const rowIn = (stop: string | undefined): string[] => (stop === undefined || stop.startsWith('no row') ? [] : [stop.slice(0, stop.indexOf(':'))]);

const each = (changes: readonly string[]) => CONTAINERS.flatMap((container) => (Object.keys(ENDS) as (keyof typeof ENDS)[]).flatMap((end) =>
  changes.flatMap((change) => (Object.keys(KEYS) as Key[]).flatMap((key) =>
    [false, true].map((isKept) => ({ container, end, change, key, isKept, kept: isKept ? ', and something keeps the key' : '' }))))));

test.each(each(Object.keys(CHANGES)))('$container, the $end row: $change while $key is handled$kept', async ({ container, end, change, key, isKept }) => {
  const path = ENDS[end];
  const { picked, hears, ahead, spans } = await take(container, path, key);
  const atKey = new Set(stopsNow());
  onTab(hears, CHANGES[change]!(path), isKept);
  picked.length = 0;
  await userEvent.keyboard(KEYS[key]);
  await settle();
  if (isKept) {
    expect(nameOf(document.activeElement)).toBe('the form');
    expect(picked).toEqual([]);
    await userEvent.keyboard(KEYS[key]);
    await settle();
  }
  const after = new Set(stopsNow());
  if (container === 'a contained PrefsDialog' && !isKept) {
    // Its box moves focus before the app hears the key, so the form keeps that focus as it keeps any other: on the same
    // row where the stop is still drawn, and on its root where it is not.
    const moved = ahead.find((stop) => atKey.has(stop));
    expect(nameOf(document.activeElement)).toBe(moved !== undefined && after.has(moved) ? moved : 'the form');
    expect(picked.filter((row) => !rowIn(moved).includes(row))).toEqual([]);
  } else {
    const wanted = ahead.find((stop) => after.has(stop));
    expect(nameOf(document.activeElement)).toBe(wanted ?? 'nothing');
    expect(picked).toEqual(rowIn(wanted));
  }
  expect(emptySpans()).toBe(spans);
  expect(thrown).toEqual([]);
});

test.each(each(Object.keys(ENDINGS)))('$container, the $end row: $change while $key is handled$kept', async ({ container, end, change, key, isKept }) => {
  const { hears, spans } = await take(container, ENDS[end], key);
  onTab(hears, [ENDINGS[change]!], isKept);
  await userEvent.keyboard(KEYS[key]);
  await settle();
  expect(formEl() === null).toBe(change === 'the form leaves the page');
  expect(emptySpans()).toBe(spans);
  expect(thrown).toEqual([]);
});
