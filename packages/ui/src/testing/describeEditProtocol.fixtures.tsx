import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createEvent, fireEvent } from '@testing-library/react';
import type { EditCallbacks } from '@weasel-js/ui-input';
import { renderWithIcons } from './withIcons';
import type { HoldProps } from '../components/Disabled';

/** Where a drag's pointer is, in client pixels, and what is held with it. */
export interface DragPoint {
  clientX: number;
  clientY: number;
  shiftKey?: boolean;
}

/** A control under test, as {@link describeEditProtocol} drives it. */
export interface EditSubject<V> {
  /** The value every case starts from. */
  value: V;
  /** The control over `value`, with `cb` under whatever names it gives the three, and `hold` spread on. */
  render(value: V, cb: EditCallbacks<V>, hold: HoldProps): ReactElement;
  /** False for a control that takes no `disabled` or `readOnly`. */
  holds?: false;
  /** What the control draws of its value, to tell a draft from the value: equal where it draws alike. */
  drawn(): unknown;
  /** A control that only draws its edits, telling no `onInput` of one, or telling it the final value just before the commit. */
  drafts?: true | 'told at commit';
  /** A pointer drag: what is pressed, and where. `to` and `past` each leave a value apart from the start's and from
   *  the other's, and `from` again leaves the start's exactly. */
  drag?: {
    target(): Element; from: DragPoint; to: DragPoint; past: DragPoint; second?(): Element;
    /** For a native input, whose drag the browser runs: what it sends with the pointer at a point while the button is
     *  down, and once it is let go. */
    native?: { input(at: DragPoint): void; change(): void };
  };
  /** An entry that runs until it is left: typed text, or a native color input's pick. `to` and `past` each leave a value
   *  apart from the start's and from each other's, and `from` again leaves the start's exactly. */
  entry?: {
    enter(text: string): void; from: string; to: string; past: string;
    leave(): void; escape?(): void;
    /** What an unmount does with it: typed text is kept. */
    unmount: 'commits' | 'cancels';
  };
  /** A key that steps the value, as it is pressed on the control. */
  key?: { target(): Element; key: string };
  /** `value` with what the drag edits gone from it. */
  without?(value: V): V;
  /** `value` with an owner's change to something the drag does not edit. */
  elsewhere?(value: V): V;
}

type Call<V> = ['input' | 'change', V] | ['cancel'];
type Caller = 'a caller that echoes onInput' | 'a commit-only caller';

/** Mounts the control for one kind of caller, whose owner can also write its value and hold it. */
function mount<V>(subject: EditSubject<V>, caller: Caller) {
  const log: Call<V>[] = [];
  const listens = caller === 'a caller that echoes onInput';
  const echoes = listens && !subject.drafts;
  let write!: (next: (was: V) => V) => void;
  let hold!: (next: HoldProps) => void;
  let value!: V;
  function Owner(): ReactElement {
    const [held, setHeld] = useState<HoldProps>({});
    const [at, setAt] = useState<{ v: V }>({ v: subject.value });
    value = at.v;
    write = (next) => setAt((was) => ({ v: next(was.v) }));
    hold = setHeld;
    return subject.render(at.v, {
      ...(listens ? { onInput: (next: V) => { log.push(['input', next]); setAt({ v: next }); } } : {}),
      onChange: (next) => { log.push(['change', next]); setAt({ v: next }); },
      onCancel: () => { log.push(['cancel']); },
    }, held);
  }
  const view = renderWithIcons(<Owner />);
  const start = subject.drawn();
  return {
    log, echoes, start,
    unmount: view.unmount,
    value: () => value,
    write: (next: (was: V) => V) => act(() => write(next)),
    hold: (next: HoldProps) => act(() => hold(next)),
    /** The edit so far ended as a cancel: the start put back where anything was sent, then `onCancel`, and no commit. */
    expectCanceled(from: V = subject.value) {
      expect(log.at(-1)).toEqual(['cancel']);
      expect(log.filter(([kind]) => kind !== 'input')).toHaveLength(1);
      if (echoes) expect(log.at(-2)).toEqual(['input', from]);
      else expect(log).toHaveLength(1);
    },
    /** The edit so far ended in one commit, with nothing after it, and the last value sent to `onInput` was the same. */
    expectCommitted(from: V = subject.value) {
      expect(log.filter(([kind]) => kind !== 'input')).toHaveLength(1);
      const last = log.at(-1)!;
      expect(last[0]).toBe('change');
      expect(last[1]).not.toEqual(from);
      if (echoes) expect(log.at(-2)).toEqual(['input', last[1]]);
      else expect(log.slice(0, -1)).toEqual(listens && subject.drafts === 'told at commit' ? [['input', last[1]]] : []);
    },
  };
}

function pointerOf<V>({ drag }: EditSubject<V>) {
  const { target, from, to, past, second, native } = drag!;
  const pointerId = 1;
  let pressed: Element | null = null;
  let down = false;
  const drive = (at: DragPoint, still: boolean): void => {
    if (down) native?.input(at);
    down &&= still;
  };
  // A control can stop drawing what was pressed; the pointer's later events are the document's either way.
  const on = (): Element => (pressed?.isConnected ? pressed : document.body);
  return {
    from, to, past,
    press: (at = from) => { pressed = target(); down = true; fireEvent.pointerDown(pressed, { ...at, pointerId, button: 0, buttons: 1 }); },
    move: (at: DragPoint, buttons = 1) => { drive(at, buttons !== 0); fireEvent.pointerMove(on(), { ...at, pointerId, buttons }); },
    release: (at: DragPoint) => {
      drive(at, false);
      fireEvent.pointerUp(on(), { ...at, pointerId, button: 0, buttons: 0 });
      native?.change();
    },
    afterEnd: () => {
      down = false;
      fireEvent.pointerMove(on(), { ...to, pointerId, button: -1, buttons: 1 });
      fireEvent.pointerUp(on(), { ...to, pointerId, button: 0, buttons: 0 });
    },
    lose: () => { down = false; fireEvent.pointerCancel(on(), { ...to, pointerId }); },
    escape: () => fireEvent.keyDown(on(), { key: 'Escape' }),
    blur: () => fireEvent.blur(window),
    secondFinger: () => {
      const other = (second ?? target)();
      fireEvent.pointerDown(other, { ...from, pointerId: 2, button: 0, buttons: 1 });
      fireEvent.pointerMove(other, { ...past, pointerId: 2, buttons: 1 });
      fireEvent.pointerUp(other, { ...past, pointerId: 2, button: 0, buttons: 0 });
    },
  };
}

/** Presses a subject's stepping key, and answers whether the control took it. */
function pressKey<V>({ key }: EditSubject<V>): boolean {
  const event = createEvent.keyDown(key!.target(), { key: key!.key });
  fireEvent(key!.target(), event);
  return event.defaultPrevented;
}

type Setup<V> = () => ReturnType<typeof mount<V>> & { pointer: ReturnType<typeof pointerOf<V>> };

/** A drag's own endings: where it is released, and what becomes of the value under it. */
function releaseCases<V>(subject: EditSubject<V>, setup: Setup<V>): void {
  const { without, elsewhere } = subject;
  it('draws the drag as it runs, and commits it once at its release', () => {
    const { log, start, pointer, expectCommitted } = setup();
    pointer.press();
    pointer.move(pointer.to);
    const there = subject.drawn();
    expect(there).not.toEqual(start);
    pointer.move(pointer.past);
    expect(subject.drawn()).not.toEqual(there);
    expect(log.some(([kind]) => kind === 'change')).toBe(false);
    pointer.release(pointer.past);
    expectCommitted();
  });

  it('commits the point it was released at, where no move reached it', () => {
    const { log, pointer, expectCommitted } = setup();
    pointer.press();
    pointer.move(pointer.to);
    const there = subject.drawn();
    const moved = log.length;
    pointer.release(pointer.past);
    expect(subject.drawn()).not.toEqual(there);
    expect(log.length).toBeGreaterThan(moved);
    expectCommitted();
  });

  it('cancels where it is released back at its start', () => {
    const { start, pointer, expectCanceled } = setup();
    pointer.press();
    pointer.move(pointer.to);
    pointer.release(pointer.from);
    expectCanceled();
    expect(subject.drawn()).toEqual(start);
  });

  it('commits at the move that shows a release nothing saw', () => {
    const { pointer, expectCommitted } = setup();
    pointer.press();
    pointer.move(pointer.to);
    pointer.move(pointer.past, 0);
    expectCommitted();
    pointer.move(pointer.to, 0);
    expectCommitted();
  });

  if (without) it('ends when what it edits goes, putting nothing back', () => {
    const { log, write, value, pointer } = setup();
    pointer.press();
    pointer.move(pointer.to);
    const sent = log.length;
    write(without);
    const left = value();
    expect(log.slice(sent)).toEqual([['cancel']]);
    pointer.move(pointer.past);
    pointer.release(pointer.past);
    expect(log).toHaveLength(sent + 1);
    expect(value()).toEqual(left);
  });

  if (elsewhere) it.each(['commit', 'cancel'])("keeps an owner's change to the rest of the value through a %s", (how) => {
    const { write, value, pointer, expectCanceled, expectCommitted } = setup();
    pointer.press();
    pointer.move(pointer.to);
    write(elsewhere);
    if (how === 'cancel') {
      pointer.escape();
      expectCanceled(elsewhere(subject.value));
    } else {
      pointer.release(pointer.past);
      expectCommitted(elsewhere(subject.value));
      expect(elsewhere(value())).toEqual(value());
    }
    expect(value()).not.toEqual(subject.value);
  });
}

const HOLDS: [string, (m: { hold(next: HoldProps): void }) => void][] = [
  ['becoming disabled', (m) => m.hold({ disabled: true })],
  ['becoming read-only', (m) => m.hold({ readOnly: true })],
];

/** What can happen to a drag before its release. */
function interruptionCases<V>(subject: EditSubject<V>, setup: Setup<V>): void {
  const { key } = subject;
  const heard = vi.fn();
  beforeEach(() => { heard.mockClear(); window.addEventListener('keydown', heard); });
  afterEach(() => window.removeEventListener('keydown', heard));

  it('sends nothing for a press that ends before it moves, however it ends', () => {
    const { log, hold, unmount, pointer } = setup();
    const ends: [string, () => void][] = [
      ['release', () => pointer.release(pointer.from)],
      ['Escape', pointer.escape],
      ['pointer cancel', pointer.lose],
      ['window blur', pointer.blur],
    ];
    if (subject.holds !== false) ends.push(
      ['becoming disabled', () => hold({ disabled: true })],
      ['press while disabled', () => hold({})],
    );
    for (const [name, end] of ends) {
      pointer.press();
      end();
      pointer.afterEnd();
      expect(log, name).toEqual([]);
    }
    pointer.press();
    unmount();
    expect(log).toEqual([]);
  });

  it.each<[string, (m: ReturnType<typeof setup>) => void]>([
    ['Escape', (m) => m.pointer.escape()],
    ['a canceled pointer', (m) => m.pointer.lose()],
    ['a window blur', (m) => m.pointer.blur()],
    ['a new press on the same pointer', (m) => m.pointer.press()],
    ...(subject.holds === false ? [] : HOLDS),
  ])('cancels on %s, and the rest of the gesture does nothing', (_, end) => {
    const m = setup();
    m.pointer.press();
    m.pointer.move(m.pointer.to);
    end(m);
    m.expectCanceled();
    expect(subject.drawn()).toEqual(m.start);
    if (heard.mock.calls.length > 0) throw new Error('Escape went past the drag it ended');
    m.pointer.release(m.pointer.from);
    m.expectCanceled();
  });

  it('cancels on unmount', () => {
    const { unmount, pointer, expectCanceled } = setup();
    pointer.press();
    pointer.move(pointer.to);
    unmount();
    expectCanceled();
  });

  it('goes on when focus leaves', () => {
    const { log, pointer, expectCommitted } = setup();
    pointer.press();
    pointer.move(pointer.to);
    const sent = log.length;
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(log).toHaveLength(sent);
    pointer.release(pointer.past);
    expectCommitted();
  });

  it('ignores a second pointer', () => {
    const { log, pointer, expectCommitted } = setup();
    pointer.press();
    pointer.secondFinger();
    expect(log).toEqual([]);
    pointer.move(pointer.to);
    const sent = log.length;
    pointer.secondFinger();
    expect(log).toHaveLength(sent);
    pointer.release(pointer.past);
    expectCommitted();
  });

  if (key) it('refuses a key step, and keeps the key from anything else', () => {
    const { log, pointer, expectCanceled } = setup();
    pointer.press();
    expect(pressKey(subject)).toBe(true);
    expect(log).toEqual([]);
    pointer.move(pointer.to);
    const sent = log.length;
    expect(pressKey(subject)).toBe(true);
    expect(log).toHaveLength(sent);
    pointer.escape();
    expectCanceled();
  });
}

/** An entry's endings: how it is left, and what can end it first. */
function entryCases<V>(subject: EditSubject<V>, setup: () => ReturnType<typeof mount<V>>): void {
  const { enter, from, to, past, leave, escape, unmount } = subject.entry!;

  it('commits once when it is left, and draws each value as it is entered', () => {
    const { log, start, expectCommitted } = setup();
    enter(to);
    const there = subject.drawn();
    expect(there).not.toEqual(start);
    enter(past);
    expect(subject.drawn()).not.toEqual(there);
    expect(log.some(([kind]) => kind === 'change')).toBe(false);
    leave();
    expectCommitted();
    leave();
    expectCommitted();
  });

  it('sends nothing where it is left untouched', () => {
    const { log } = setup();
    leave();
    expect(log).toEqual([]);
  });

  it('cancels where it is left back at its start', () => {
    const { start, expectCanceled } = setup();
    enter(to);
    enter(from);
    leave();
    expectCanceled();
    expect(subject.drawn()).toEqual(start);
  });

  if (escape) it('cancels on Escape', () => {
    const { start, expectCanceled } = setup();
    enter(to);
    escape();
    expectCanceled();
    expect(subject.drawn()).toEqual(start);
  });

  it.each(subject.holds === false ? [] : HOLDS)('cancels on %s, and leaving it then does nothing', (_, end) => {
    const m = setup();
    enter(to);
    end(m);
    m.expectCanceled();
    expect(subject.drawn()).toEqual(m.start);
    leave();
    m.expectCanceled();
  });

  it(`${unmount} on unmount`, () => {
    const m = setup();
    enter(to);
    m.unmount();
    if (unmount === 'commits') m.expectCommitted();
    else m.expectCanceled();
  });
}

/**
 * The endings table of `docs/conventions.md` ("Edit callbacks"), run against a control for a caller that echoes
 * `onInput` and for one that passes only `onChange` and `onCancel`. A subject is tested on what it has: a drag, an
 * entry, a key.
 */
export function describeEditProtocol<V>(name: string, subject: EditSubject<V>): void {
  const { drag, entry, key } = subject;
  describe.each<Caller>(['a caller that echoes onInput', 'a commit-only caller'])(`${name} edits, for %s`, (caller) => {
    if (drag) describe('dragged', () => {
      const setup: Setup<V> = () => ({ ...mount(subject, caller), pointer: pointerOf(subject) });
      releaseCases(subject, setup);
      interruptionCases(subject, setup);
    });

    if (entry) describe('entered', () => entryCases(subject, () => mount(subject, caller)));

    if (key) it('commits each key step as an edit of its own', () => {
      const { log, value, expectCommitted } = mount(subject, caller);
      expect(pressKey(subject)).toBe(true);
      expectCommitted();
      log.length = 0;
      const from = value();
      pressKey(subject);
      expectCommitted(from);
    });
  });
}
