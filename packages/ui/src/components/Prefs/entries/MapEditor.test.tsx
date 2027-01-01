import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { PrefMap } from '@weasel-js/prefs';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { MapEditor } from './MapEditor';
import { renderWithIcons } from '../../../testing/withIcons';

afterEach(cleanup);

const PREF: PrefMap = {
  kind: 'map', name: 'Points', description: '', default: {},
  item: { kind: 'object', name: 'Point', description: '', default: { x: 0 }, children: { x: { kind: 'number', name: 'X', description: '', default: 0 } } },
} as PrefMap;

/** An owner that stores a copy of what it is given, as a store that clones on write does. */
function Cloning() {
  const [value, setValue] = useState<Record<string, unknown>>({ a: { x: 1 } });
  return <MapEditor pref={PREF} value={value} onChange={(next) => setValue(structuredClone(next))} renderValue={(_, __, name) => <span>{name}</span>} />;
}

describe('MapEditor', () => {
  it('writes a deferred value edit to the renamed entry', () => {
    let deferred: ((value: unknown) => void) | undefined;
    function Owner() {
      const [value, setValue] = useState<Record<string, unknown>>({ studio: 1 });
      return <MapEditor pref={PREF} value={value} onChange={setValue}
        renderValue={(held, set) => {
          deferred ??= set;
          return <output>{JSON.stringify([Object.keys(value), held])}</output>;
        }} />;
    }
    renderWithIcons(<Owner />);
    fireEvent.change(screen.getByRole('textbox', { name: /key$/ }), { target: { value: 'office' } });
    act(() => deferred?.(2));
    expect(screen.getByRole('status')).toHaveTextContent('[["office"],2]');
  });

  it('keeps a just-added row when its owner echoes an equal copy of the record', () => {
    renderWithIcons(<Cloning />);
    expect(screen.getAllByRole('textbox', { name: /key$/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Add/ }));
    expect(screen.getAllByRole('textbox', { name: /key$/ })).toHaveLength(2);
  });

  it('holds back a key starting with $, which a stored split value uses', () => {
    const written: Record<string, unknown>[] = [];
    renderWithIcons(<MapEditor pref={PREF} value={{ a: { x: 1 } }} onChange={(next) => written.push(next)} renderValue={(_, __, name) => <span>{name}</span>} />);
    fireEvent.change(screen.getByRole('textbox', { name: /key$/ }), { target: { value: '$by' } });
    expect(written.at(-1)).toEqual({});
    expect(screen.getByRole('textbox', { name: /key$/ })).toHaveValue('$by');
  });

  /** An editor of numbers whose owner keeps what `keep` returns for each write. */
  function Owned({ start, keep }: { start: Record<string, unknown>; keep: (next: Record<string, unknown>, held: Record<string, unknown>) => Record<string, unknown> }) {
    const [held, setHeld] = useState(start);
    return (
      <>
        <MapEditor pref={PREF} value={held} onChange={(next) => setHeld((now) => keep(next, now))}
          renderValue={(value, set, name) => <input type="number" aria-label={name} value={String(value)} onChange={(e) => set(Number(e.target.value))} />} />
        <button type="button" onClick={() => setHeld((now) => ({ ...now, a: 9 }))}>outside</button>
      </>
    );
  }
  const keys = () => screen.getAllByRole('textbox', { name: /key$/ }).map((el) => (el as HTMLInputElement).value);
  const values = () => screen.getAllByRole('spinbutton').map((el) => Number((el as HTMLInputElement).value));
  const typeKey = (i: number, value: string) => fireEvent.change(screen.getAllByRole('textbox', { name: /key$/ })[i]!, { target: { value } });
  const add = () => fireEvent.click(screen.getByRole('button', { name: /^Add/ }));
  const sorted = (next: Record<string, unknown>) => Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1)));

  it('keeps its rows in place, blank ones among them, when its owner hands the record back in another order', () => {
    renderWithIcons(<Owned start={{ medium: 1, small: 2 }} keep={sorted} />);
    add();
    add();
    typeKey(2, 'large');
    expect(keys()).toEqual(['medium', 'small', 'large', '']);
  });

  it('puts back an entry whose edit its owner refuses, and keeps a blank row', () => {
    renderWithIcons(<Owned start={{ a: 1, b: 2 }} keep={(next, held) => (Object.values(next).some((v) => Number(v) < 0) ? held : next)} />);
    add();
    fireEvent.change(screen.getAllByRole('spinbutton')[0]!, { target: { value: '-5' } });
    expect(values().slice(0, 2)).toEqual([1, 2]);
    expect(keys()).toEqual(['a', 'b', '']);
    fireEvent.change(screen.getAllByRole('spinbutton')[1]!, { target: { value: '7' } });
    expect(values().slice(0, 2)).toEqual([1, 7]);
  });

  it('puts back a removed or a renamed entry its owner refuses', () => {
    renderWithIcons(<Owned start={{ a: 1, b: 2 }} keep={(_, held) => held} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Point 1' }));
    typeKey(1, 'bc');
    expect(keys()).toEqual(['a', 'b']);
  });

  it('takes a change from outside into its row and leaves the others being typed alone', () => {
    renderWithIcons(<Owned start={{ a: 1, b: 2 }} keep={(next) => next} />);
    add();
    typeKey(1, '');
    fireEvent.click(screen.getByRole('button', { name: 'outside' }));
    expect(keys()).toEqual(['a', '', '']);
    expect(values()[0]).toBe(9);
    typeKey(1, 'c');
    expect(keys()).toEqual(['a', 'c', '']);
  });

  it('holds a row whose key repeats another until it is typed on', () => {
    renderWithIcons(<Owned start={{ a: 1 }} keep={sorted} />);
    add();
    typeKey(1, 'a');
    typeKey(1, 'ab');
    expect(keys()).toEqual(['a', 'ab']);
    expect(values()[0]).toBe(1);
  });

  it('keeps a stored entry when a row before or after it is typed through its key, and stores the row once its key is its own', () => {
    const written: Record<string, unknown>[] = [];
    const keep = (next: Record<string, unknown>) => { written.push(next); return next; };
    renderWithIcons(<Owned start={{ a: 1, b: 2 }} keep={keep} />);
    typeKey(1, 'a');
    expect(written.at(-1)).toEqual({ a: 1 });
    expect(keys()).toEqual(['a', 'a']);
    expect(values()).toEqual([1, 2]);
    typeKey(1, 'ap');
    expect(written.at(-1)).toEqual({ a: 1, ap: 2 });
    cleanup();
    written.length = 0;
    renderWithIcons(<Owned start={{ x: 3, a: 1 }} keep={keep} />);
    typeKey(0, 'a');
    expect(written.at(-1)).toEqual({ a: 1 });
    expect(values()).toEqual([3, 1]);
    typeKey(1, 'b');
    expect(written.at(-1)).toEqual({ a: 3, b: 1 });
    expect(keys()).toEqual(['a', 'b']);
  });

  it('drafts an entry as the record its commit would write, and gives a held row no draft', () => {
    const drafted: Record<string, unknown>[] = [];
    function Drafting() {
      const [held, setHeld] = useState<Record<string, unknown>>({ a: 1, b: 2 });
      return (
        <MapEditor pref={PREF} value={held} onChange={setHeld} onDraft={(next) => drafted.push(next)}
          renderValue={(_, __, name, ___, draft) => <button type="button" disabled={!draft} onClick={() => draft?.(5)}>draft {name}</button>} />
      );
    }
    renderWithIcons(<Drafting />);
    const drafts = () => screen.getAllByRole('button', { name: /^draft/ });
    typeKey(1, 'a');
    expect(drafts()[1]).toBeDisabled();
    fireEvent.click(drafts()[0]!);
    expect(drafted.at(-1)).toEqual({ a: 5 });
    typeKey(1, '$by');
    expect(drafts()[1]).toBeDisabled();
    typeKey(1, 'c');
    fireEvent.click(drafts()[1]!);
    expect(drafted.at(-1)).toEqual({ a: 1, c: 5 });
  });

  it('shows a change from outside to the entry a held row stands for, and writes it under the key finished', () => {
    const written: Record<string, unknown>[] = [];
    function Refusing() {
      const [held, setHeld] = useState<Record<string, unknown>>({ North: 10 });
      return (
        <>
          <MapEditor pref={PREF} value={held} onChange={(next) => { written.push(next); if (Object.keys(next).length > 0) setHeld(next); }}
            renderValue={(value, set, name) => <input type="number" aria-label={name} value={String(value)} onChange={(e) => set(Number(e.target.value))} />} />
          <button type="button" onClick={() => setHeld((now) => ({ ...now, North: 20 }))}>outside</button>
        </>
      );
    }
    renderWithIcons(<Refusing />);
    typeKey(0, '');
    fireEvent.click(screen.getByRole('button', { name: 'outside' }));
    expect(values()).toEqual([20]);
    typeKey(0, 'South');
    expect(written.at(-1)).toEqual({ South: 20 });
  });

  it('keeps a value the reader edited on a held row over a change from outside', () => {
    const written: Record<string, unknown>[] = [];
    function Refusing() {
      const [held, setHeld] = useState<Record<string, unknown>>({ North: 10 });
      return (
        <>
          <MapEditor pref={PREF} value={held} onChange={(next) => { written.push(next); if (Object.keys(next).length > 0) setHeld(next); }}
            renderValue={(value, set, name) => <input type="number" aria-label={name} value={String(value)} onChange={(e) => set(Number(e.target.value))} />} />
          <button type="button" onClick={() => setHeld((now) => ({ ...now, North: 20 }))}>outside</button>
        </>
      );
    }
    renderWithIcons(<Refusing />);
    typeKey(0, '');
    fireEvent.change(screen.getAllByRole('spinbutton')[0]!, { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'outside' }));
    expect(values()).toEqual([15]);
    typeKey(0, 'South');
    expect(written.at(-1)).toEqual({ South: 15 });
  });
});
