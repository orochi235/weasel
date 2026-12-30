import { isApplePlatform, isNode } from '@weasel-js/gestures';
import { containsComposed, isEditableTarget } from '@weasel-js/routing';
import { type HeldKeys, ambiguousRepeat, idOf, isChord, matchingPresses } from './heldKeys';
import type { KeyStateAttachOptions } from './keyState';

/** What an attachment feeds: the poll's keys, and its two ways of telling subscribers. */
export interface KeySink {
  readonly keys: HeldKeys;
  notify(): void;
  /** Mark everything up in every attachment, and notify if that changed anything: at once, or in a microtask when
   *  `later`, for a release found while the poll is being read (a React render reads one). */
  release(later?: boolean): void;
}

/** One target a poll listens on. */
export interface KeyAttachment {
  /** Release what was held in the document an element target has since left. The DOM reports no adoption, so each read
   *  asks. */
  settle(): void;
  /** Forget the presses it was following, as everything has been marked up. */
  drop(): void;
  /** Stop listening. */
  detach(): void;
}

/** What an attachment decided about a press when it went down, which its repeats and keyup follow. */
interface Press {
  /** Typed into an editable element, so kept out of the poll. */
  readonly skipped: boolean;
  /** The poll's to keep from the browser: a code it owns, not skipped and not a chord. */
  readonly ours: boolean;
  /** Whether a keydown of it was in fact prevented, so its keyup is too. */
  prevented: boolean;
}

/** An attachment's record of each key's press. The capture listeners decide and retire presses; the bubble ones ask
 *  {@link hearing} for the press of the event they are hearing, which may have been retired or dropped since. */
function createPresses(owned: ReadonlySet<string>, skips: (e: KeyboardEvent) => boolean) {
  const live = new Map<string, Press>();
  const byEvent = new WeakMap<Event, Press>();
  const keyCodes = new Map<string, number>();
  const match = (e: KeyboardEvent, release: boolean) => matchingPresses(e, (id) => live.has(id), keyCodes, release);
  const remove = (id: string): void => { live.delete(id); keyCodes.delete(id); };
  return {
    down(e: KeyboardEvent): Press {
      const id = idOf(e);
      let press = e.repeat ? live.get(id) : undefined;
      if (e.repeat && !press) {
        const matches = match(e, false);
        if (ambiguousRepeat(e)) for (const key of matches) remove(key);
        else if (matches[0] !== undefined) press = live.get(matches[0]);
      }
      if (!press) {
        const skipped = skips(e);
        press = { skipped, ours: !skipped && owned.has(e.code) && !isChord(e), prevented: false };
        live.set(id, press);
        if (!e.code) keyCodes.set(id, e.keyCode);
      }
      byEvent.set(e, press);
      return press;
    },
    up(e: KeyboardEvent): Press | undefined {
      const matches = match(e, true);
      const press = matches[0] === undefined ? undefined : live.get(matches[0]);
      for (const id of matches) remove(id);
      if (press) byEvent.set(e, press);
      return press;
    },
    hearing: (e: Event): Press | undefined => byEvent.get(e),
    drop(): void {
      live.clear();
      keyCodes.clear();
    },
  };
}

/** Whether `target` is a window, from this realm or any other. */
const isWindow = (target: Window | HTMLElement): target is Window => (target as Window).window === target;

/** Calls `release` when the document `target` is in hides or its window blurs. An element can be adopted into another
 *  document (a popout's) after attaching; `follow` moves the listeners there, and releases, when it has been. */
function watchDocument(target: Window | HTMLElement, release: (later?: boolean) => void) {
  // A blur listener of its own: `addEventListener` folds one already added, so a shared
  // `release` would leave with whichever attachment detached first.
  const onBlur = () => release();
  const onVisibility = (event: Event) => {
    if ((event.currentTarget as Document).hidden) release();
  };
  const current = (): Document => (isWindow(target) ? target.document : target.ownerDocument);
  let doc = current();
  const watch = () => {
    doc.defaultView?.addEventListener('blur', onBlur);
    doc.addEventListener('visibilitychange', onVisibility);
  };
  const stop = () => {
    doc.defaultView?.removeEventListener('blur', onBlur);
    doc.removeEventListener('visibilitychange', onVisibility);
  };
  watch();
  return {
    follow(later = false): void {
      const now = current();
      if (now === doc) return;
      stop();
      doc = now;
      watch();
      release(later);
    },
    stop,
  };
}

/** Feed `sink` the keys typed at `target`. */
export function attachKeys(target: Window | HTMLElement, options: KeyStateAttachOptions, sink: KeySink): KeyAttachment {
  const { keys, notify, release } = sink;
  const skipInEditable = options.skipInEditable ?? true;
  const skips = (e: KeyboardEvent): boolean => skipInEditable && isEditableTarget(e.target);
  const presses = createPresses(new Set(options.preventDefault ?? []), skips);
  const apple = isApplePlatform();
  const { follow, stop } = watchDocument(target, release);

  const onKeyDown = (event: Event) => {
    const e = event as KeyboardEvent;
    follow();
    if (presses.down(e).skipped) return;
    if (keys.press(e, apple, !skips(e))) notify();
  };
  const onKeyUp = (event: Event) => {
    const e = event as KeyboardEvent;
    follow();
    const skipped = presses.up(e)?.skipped || skips(e);
    if (keys.lift(e, apple, !skipped)) notify();
  };

  // In the bubble phase: the dispatcher's keyboard channel skips a keydown whose default is prevented.
  const onDownBubbled = (event: Event) => {
    const press = presses.hearing(event);
    if (!press?.ours) return;
    press.prevented = true;
    event.preventDefault();
  };
  const onUpBubbled = (event: Event) => {
    if (presses.hearing(event)?.prevented) event.preventDefault();
  };

  const onFocusOut = (event: Event) => {
    const to = (event as FocusEvent).relatedTarget;
    if (!isNode(to) || !containsComposed(target as HTMLElement, to)) release();
  };

  const on: Array<[string, EventListener, boolean]> = [
    ['keydown', onKeyDown, true],
    ['keyup', onKeyUp, true],
    ['keydown', onDownBubbled, false],
    ['keyup', onUpBubbled, false],
  ];
  if (!isWindow(target)) on.push(['focusout', onFocusOut, true]);
  for (const [type, fn, capture] of on) target.addEventListener(type, fn, capture);
  return {
    // Not for a window: its document can be another origin's by now, which throws when read.
    settle: () => { if (!isWindow(target)) follow(true); },
    drop: presses.drop,
    detach() {
      for (const [type, fn, capture] of on) target.removeEventListener(type, fn, capture);
      stop();
    },
  };
}
