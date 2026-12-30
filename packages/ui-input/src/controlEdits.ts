/**
 * One edit of a control's value, from its first input to the one callback that ends it: what `onInput`, `onChange`
 * and `onCancel` are sent however the edit ends. `docs/conventions.md` ("Edit callbacks") has the table this keeps.
 */
import { deepEqual } from '@weasel-js/registry';

/** The edit callbacks a control reports through, as `docs/conventions.md` ("Edit callbacks") defines them. */
export interface EditCallbacks<V> {
  onInput?: (next: V) => void;
  onChange?: (next: V) => void;
  onCancel?: () => void;
}

/** The part of a value one edit changes. Made for that edit, so it may remember what it last wrote. */
export interface EditPart<V, P> {
  /** The part as it stands in `whole`, or undefined once it is gone. */
  read(whole: V): P | undefined;
  /** `whole` with only this part changed. */
  write(whole: V, part: P): V;
}

/** Options for {@link ControlEdits.begin}. */
export interface BeginOptions<P> {
  /** What the control drew at the start, where that differs from the value (4.2 drawn on the stop at 4). An edit that
   *  ends here changed nothing. Default: the part itself. */
  drawn?: P;
  /** The value stands for several: any result is a change, and a cancel has nothing to put back. */
  mixed?: boolean;
  /** Whether two parts are one value. Default `deepEqual`. */
  same?: (a: P, b: P) => boolean;
}

/** One edit, from {@link ControlEdits.begin}. Once it is closed, every call on it does nothing. */
export interface Edit<P> {
  /** The part as the first input found it, which a cancel puts back. */
  readonly from: P;
  readonly open: boolean;
  /** Moves the rollback and commit baseline to a value independently written by the owner. */
  rebase(next: P): void;
  /** Where the edit has reached: what the owner wrote back since the last input, else that input. */
  now(): P;
  /** A value to preview, sent to `onInput`, or drawn by the control for a caller with none. */
  input(next: P): void;
  /** As `input`, shown by the control but not sent to `onInput`. */
  draft(next: P): void;
  /** Ends the edit at `next`, or at `now()`. One that ends where it began is canceled instead. */
  commit(next?: P): void;
  /** Ends the edit unkept, putting back `to`, or `from` when none is given. A whole-value edit reads an explicit
   *  `undefined` as the value to put back, as `commit` does; call `cancel()` with no argument for `from`. */
  cancel(to?: P): void;
}

/** The callbacks of a control nested in another, from {@link ControlEdits.nested}. */
export type NestedEdit<P> = Required<EditCallbacks<P>> & {
  /** The edit this control was driving is over, or was refused, so what it sends until its own edit ends is ignored. */
  readonly over: boolean;
};

/** A control's edits, one at a time, from {@link createControlEdits}. */
export interface ControlEdits<V> {
  /** Opens an edit of the whole value, or of one `part` of it. Null while another edit is open, while the control
   *  refuses edits, or when the part is not there. Nothing is sent until its first input. */
  begin(part?: undefined, opts?: BeginOptions<V>): Edit<V> | null;
  begin<P>(part: EditPart<V, P>, opts?: BeginOptions<P>): Edit<P> | null;
  /** A whole edit at once: a key step, a click that inserts. False when `begin` would refuse. */
  step(next: V): boolean;
  step<P>(next: P, part: EditPart<V, P>, opts?: BeginOptions<P>): boolean;
  /**
   * Callbacks for a control nested in this one, whose own edits drive edits of this value. `open` begins the edit
   * that each of its edits drives. `key` names the nested control, so callbacks made again on a later render carry on
   * the edit it has open.
   */
  nested<P>(key: unknown, open: () => Edit<P> | null): NestedEdit<P>;
  /** Whether an edit is open, from its `begin`. */
  readonly active: boolean;
  /** What to draw: the owner's value, or the draft over it. `over` is a value the host does not answer yet, as in
   *  the render that brings it. */
  shown(over?: V): V;
  /** After each change to what the host answers: cancels if the control now refuses, drops the edit if its part is
   *  gone, and takes up what the owner wrote over a draft. */
  sync(): void;
  /** Commits what is open where it has reached, as the end of its gesture would. */
  commit(): void;
  /** Cancels what is open. For an unmount or a change of owner. */
  end(): void;
}

/** What a control's edits call: its owner's callbacks, and what takes a rollback in place of two of them. */
export interface HostCallbacks<V> extends EditCallbacks<V> {
  /** An edit that had input ended unkept. Called alone, in place of the `onInput` of the start and the `onCancel` it would
   *  send, for an owner that puts the start back itself and must not take it for a movement. */
  onRollback?: () => void;
}

/** The value, callbacks and hold, read live. */
export interface EditHost<V> {
  value(): V;
  callbacks(): HostCallbacks<V>;
  /** Whether the control refuses edits: disabled or read-only. */
  refuses(): boolean;
  /** A draft changed, or an edit that had sent or drafted something ended: draw again. */
  redraw(): void;
}

/** What the control keeps of its open edit, apart from the handle it gave out. */
interface Running<V> {
  commit(): void;
  cancel(): void;
  settle(): void;
  shown(whole: V): V;
}

const WHOLE: EditPart<unknown, unknown> = { read: (whole) => whole, write: (_, part) => part };

/** Whether `part` is there in `whole`. A whole value always is, `undefined` included. */
function holds<V, P>(part: EditPart<V, P>, whole: V): boolean {
  return (part as unknown) === WHOLE || part.read(whole) !== undefined;
}

/** Runs both, the second though the first throws: a caller told of a preview always hears how it ended. */
function inTurn(first: () => void, second: () => void): void {
  try {
    first();
  } finally {
    second();
  }
}

/** Explicit undefined can end a whole-value edit because it is itself a value there. */
function hasExplicitEnd<V, P>(part: EditPart<V, P>, args: readonly (P | undefined)[]): boolean {
  return args.length > 0 && (args[0] !== undefined || (part as unknown) === WHOLE);
}

function editBaseline<P>(initial: P, opts: BeginOptions<P>, same: (a: P, b: P) => boolean) {
  let from = initial;
  let mixed = opts.mixed ?? false;
  let drawn = opts.drawn === undefined ? null : { at: opts.drawn };
  return {
    get from() { return from; },
    get mixed() { return mixed; },
    touch(at: P) {
      if (!same(at, from)) drawn = null;
      from = at;
    },
    rebase(at: P) {
      from = at;
      drawn = null;
      mixed = false;
    },
    matches(final: P) {
      return !mixed && (same(final, from) || (drawn !== null && same(final, drawn.at)));
    },
  };
}

function openEdit<V, P>(
  host: EditHost<V>, part: EditPart<V, P>, opts: BeginOptions<P>, onClose: () => void,
): { edit: Edit<P>; running: Running<V> } {
  const { same = deepEqual } = opts;
  const read = (): P => part.read(host.value()) as P;
  let open = true;
  let touched = false;
  let drafting = false;
  const baseline = editBaseline(read(), opts, same);
  // The last input or draft, what the owner's part was when it was made, and the last value `onInput` was sent.
  let last = baseline.from;
  let seen = baseline.from;
  let sent: { at: P } | null = null;

  const close = (): void => {
    open = false;
    onClose();
    if (touched) host.redraw();
  };
  /** The edit opens here, at its first input, so it begins from the part as it stands now. */
  const touch = (): void => {
    if (touched) return;
    touched = true;
    baseline.touch(read());
  };
  const putBack = (to: P): void => {
    const { onInput, onCancel, onRollback } = host.callbacks();
    // A nested control's putback has already sent it, and the owner has written nothing since.
    const back = sent !== null && deepEqual(sent.at, to) && deepEqual(now(), to);
    close();
    if (!touched) return;
    last = to;
    if (onRollback) { onRollback(); return; }
    inTurn(() => {
      if (sent && !back && !baseline.mixed && holds(part, host.value())) onInput?.(part.write(host.value(), to));
    }, () => onCancel?.());
  };
  const settle = (): void => {
    if (!open) return;
    if (host.refuses() || !holds(part, host.value())) { putBack(baseline.from); return; }
    if (!touched) return;
    const at = read();
    if (same(at, seen)) return;
    // The owner's write wins over the draft, and a value that later returns to where the draft began does not revive it.
    last = seen = at;
    drafting = false;
  };
  const ready = (): boolean => {
    settle();
    return open;
  };
  const draft = (next: P): void => {
    touch();
    last = next;
    seen = read();
    drafting = true;
    host.redraw();
  };
  const now = (): P => {
    if (!open || !touched) return open && holds(part, host.value()) ? read() : last;
    if (!holds(part, host.value())) return last;
    const at = read();
    return same(at, seen) ? last : at;
  };

  const edit: Edit<P> = {
    get from() { return touched || !open ? baseline.from : now(); },
    get open() { return open; },
    now,
    rebase(next) {
      if (open) baseline.rebase(next);
    },
    draft: (next) => { if (ready()) draft(next); },
    input(next) {
      if (!ready()) return;
      const { onInput } = host.callbacks();
      if (!onInput) { draft(next); return; }
      touch();
      last = next;
      seen = read();
      sent = { at: next };
      if (drafting) host.redraw();
      drafting = false;
      onInput(part.write(host.value(), next));
    },
    commit(...end) {
      if (!ready()) return;
      const given = hasExplicitEnd(part, end);
      if (!touched && !given) { close(); return; }
      const fresh = !touched;
      const final = given ? (end[0] as P) : now();
      touch();
      if (baseline.matches(final)) {
        // Nothing was sent, so there is nothing to take back.
        if (fresh) touched = false;
        putBack(baseline.from);
        return;
      }
      const { onInput, onChange } = host.callbacks();
      const whole = part.write(host.value(), final);
      // A value the owner wrote back is not sent to it again.
      const tell = fresh || (sent !== null && (given || drafting) && !same(final, sent.at));
      last = final;
      // A whole edit at once drew nothing to take down.
      if (fresh) touched = false;
      close();
      inTurn(() => { if (tell) onInput?.(whole); }, () => onChange?.(whole));
    },
    cancel(...to) {
      if (open) putBack(hasExplicitEnd(part, to) ? (to[0] as P) : baseline.from);
    },
  };
  const running: Running<V> = {
    commit: () => edit.commit(),
    cancel: () => edit.cancel(),
    settle,
    shown: (whole) => (drafting && holds(part, whole) && same(part.read(whole) as P, seen) ? part.write(whole, last) : whole),
  };
  return { edit, running };
}

/**
 * The edits of one control: opens them one at a time, sends what each ending owes the owner's callbacks, and holds
 * the draft a caller with no `onInput` is shown. It knows nothing of what drives an edit: a pointer drag, a key, typing
 * and a native input each call it.
 *
 * After an edit's first `onInput`, exactly one of `onChange` and `onCancel` follows. Every value sent is the owner's
 * value as it is then, with only the edit's part changed.
 */
export function createControlEdits<V>(host: EditHost<V>): ControlEdits<V> {
  let running: Running<V> | null = null;
  // The edit each nested control drives until its own ends, or null where none would open for it.
  const driven = new Map<unknown, Edit<unknown> | null>();

  const begin = <P>(part: EditPart<V, P> | undefined, opts: BeginOptions<P> = {}): Edit<P> | null => {
    running?.settle();
    const target = part ?? (WHOLE as EditPart<V, P>);
    if (running !== null || host.refuses() || !holds(target, host.value())) return null;
    const opened = openEdit(host, target, opts, () => { running = null; });
    running = opened.running;
    return opened.edit;
  };
  const step = <P>(next: P, part?: EditPart<V, P>, opts?: BeginOptions<P>): boolean => {
    const edit = begin(part, opts);
    edit?.commit(next);
    return edit !== null;
  };
  const nested = <P>(key: unknown, open: () => Edit<P> | null): NestedEdit<P> => {
    const drive = (): Edit<P> | null => {
      if (!driven.has(key)) driven.set(key, open() as Edit<unknown> | null);
      return driven.get(key) as Edit<P> | null;
    };
    return {
      get over() { return driven.has(key) && !driven.get(key)?.open; },
      onInput: (next) => drive()?.input(next),
      onChange: (next) => {
        const edit = drive();
        driven.delete(key);
        edit?.commit(next);
      },
      onCancel: () => {
        const edit = driven.get(key);
        driven.delete(key);
        edit?.cancel();
      },
    };
  };
  return {
    begin: begin as ControlEdits<V>['begin'],
    step: step as ControlEdits<V>['step'],
    nested,
    get active() { return running !== null; },
    shown: (...over) => {
      const whole = over.length > 0 ? (over[0] as V) : host.value();
      return running ? running.shown(whole) : whole;
    },
    sync: () => running?.settle(),
    commit: () => running?.commit(),
    end: () => running?.cancel(),
  };
}
