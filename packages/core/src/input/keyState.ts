/**
 * Which physical keys are down right now — the poll a game loop or character
 * controller reads each step. This is raw input state, not routing: it sees
 * every key whether or not a binding claims it, and a binding claiming a key
 * does not hide it from here.
 */

import { isApplePlatform } from '@weasel-js/gestures';
import { createEmitter } from '@weasel-js/registry';
import { isEditableTarget, type ModifierState } from '@weasel-js/routing';

/** Options for {@link KeyState.attach}. */
export interface KeyStateAttachOptions {
  /** Ignore presses whose target is an input, textarea or contenteditable
   *  element. Their releases are always taken. Default `true`. */
  skipInEditable?: boolean;
  /** `KeyboardEvent.code`s whose keydown and keyup have their default
   *  prevented — the keys a game owns, so Space and the arrows stop scrolling
   *  the page. A press made with Ctrl, Alt or Meta held is left to the browser
   *  (Ctrl+D still bookmarks), and a keyup is prevented only if its press was. */
  preventDefault?: readonly string[];
}

/** A poll of which physical keys are down, fed by {@link KeyState.attach}. */
export interface KeyState {
  /** Whether any of these physical keys, by `KeyboardEvent.code`
   *  (`'KeyA'`, `'Space'`, `'ArrowLeft'`), is down. Codes name positions, so
   *  WASD stays in place on any layout. */
  isDown(code: string | readonly string[]): boolean;
  /** Whether a key down produced any of these `KeyboardEvent.key` values when
   *  it was pressed. Single characters compare case-insensitively. */
  isKeyDown(key: string | readonly string[]): boolean;
  /** Whether any of these codes was freshly pressed since it was last taken;
   *  clears them. Autorepeat is not a press. A press is taken once, so two
   *  readers of the same code see it once between them. */
  take(code: string | readonly string[]): boolean;
  /** Every code down. The set is live — copy it to keep it. */
  codes(): ReadonlySet<string>;
  /** The modifiers held. The same object until one changes, so it serves as
   *  a `useSyncExternalStore` snapshot. */
  modifiers(): ModifierState;
  /** Called on every change of what is down. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Mark everything up and drop untaken presses. */
  release(): void;
  /**
   * Listen on `target` — `window`, or an element whose subtree has focus.
   * Everything is released when the keyups can no longer arrive: the window
   * blurs, the document hides, or focus leaves an element target. On an Apple
   * platform, which delivers no keyup for a key released while Cmd is held,
   * the last Meta key coming up also releases every key but the modifiers.
   * A key that reports no `code` (virtual and IME keyboards) is seen only by
   * `isKeyDown`. Returns the detach, which also releases.
   */
  attach(target: Window | HTMLElement, options?: KeyStateAttachOptions): () => void;
}

const MODIFIER_CODES: Record<keyof ModifierState, readonly string[]> = {
  shift: ['ShiftLeft', 'ShiftRight'],
  ctrl: ['ControlLeft', 'ControlRight'],
  alt: ['AltLeft', 'AltRight'],
  meta: ['MetaLeft', 'MetaRight'],
};
const MODIFIER_SET = new Set(Object.values(MODIFIER_CODES).flat());

/** Whether `e` is a chord: Ctrl, Alt or Meta held, other than by the key itself going down. */
const isChord = (e: KeyboardEvent): boolean =>
  (e.ctrlKey && !MODIFIER_CODES.ctrl.includes(e.code))
  || (e.altKey && !MODIFIER_CODES.alt.includes(e.code))
  || (e.metaKey && !MODIFIER_CODES.meta.includes(e.code));

const sameModifiers = (a: ModifierState, b: ModifierState): boolean =>
  a.shift === b.shift && a.ctrl === b.ctrl && a.alt === b.alt && a.meta === b.meta;

/** Which presses of the `owned` codes an attachment keeps from the browser. */
function createClaims(owned: ReadonlySet<string>) {
  /** Codes whose press was prevented, until their keyup. */
  const claimed = new Set<string>();
  return {
    press(e: KeyboardEvent, skipped: boolean): void {
      // A repeat belongs to whoever its press went to, though a modifier has gone down since.
      if (!e.repeat) claimed.delete(e.code);
      if (skipped) return;
      if (owned.has(e.code) && !isChord(e)) claimed.add(e.code);
      if (claimed.has(e.code)) e.preventDefault();
    },
    lift(e: KeyboardEvent): void {
      if (claimed.delete(e.code)) e.preventDefault();
    },
  };
}

const fold = (key: string): string => (key.length === 1 ? key.toLowerCase() : key);
/** A key's entry in what is down: its code, or for a key with none, its key, which no code can equal. */
const idOf = (e: KeyboardEvent): string => e.code || ` ${fold(e.key)}`;
const list = (v: string | readonly string[]): readonly string[] => (typeof v === 'string' ? [v] : v);

/** A new {@link KeyState} with nothing down. It hears nothing until attached;
 *  in React, `useKeyState` attaches one for a component's lifetime. */
export function createKeyState(): KeyState {
  // code → the folded key it produced when pressed
  const down = new Map<string, string>();
  const codeSet = new Set<string>();
  const presses = new Set<string>();
  const mods: ModifierState = { shift: false, ctrl: false, alt: false, meta: false };
  let held: ModifierState = { ...mods };
  const listeners = createEmitter();
  const notify = listeners.emit;

  const remove = (code: string): boolean => {
    codeSet.delete(code);
    return down.delete(code);
  };

  const release = () => {
    const changed = down.size > 0 || presses.size > 0 || mods.shift || mods.ctrl || mods.alt || mods.meta;
    down.clear();
    codeSet.clear();
    presses.clear();
    mods.shift = mods.ctrl = mods.alt = mods.meta = false;
    if (changed) notify();
  };

  // A modifier's keyup can land in another window (alt-tab, cmd-tab), so trust
  // the flags every event carries over the keys we saw go down. `apple`: Meta
  // coming up, by its keyup or by its flag alone, releases what it swallowed.
  const reconcile = (e: KeyboardEvent, apple: boolean): boolean => {
    let changed = false;
    const flags: ModifierState = { shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey };
    const metaUp = mods.meta && !flags.meta;
    for (const m of Object.keys(MODIFIER_CODES) as Array<keyof ModifierState>) {
      if (mods[m] !== flags[m]) {
        mods[m] = flags[m];
        changed = true;
      }
      if (!flags[m]) for (const code of MODIFIER_CODES[m]) changed = remove(code) || changed;
    }
    if (metaUp && apple) for (const id of [...down.keys()]) if (!MODIFIER_SET.has(id)) changed = remove(id) || changed;
    return changed;
  };

  const state: KeyState = {
    isDown: (code) => list(code).some((c) => codeSet.has(c)),
    isKeyDown: (key) => {
      const want = new Set(list(key).map(fold));
      for (const k of down.values()) if (want.has(k)) return true;
      return false;
    },
    take: (code) => {
      let hit = false;
      for (const c of list(code)) hit = presses.delete(c) || hit;
      return hit;
    },
    codes: () => codeSet,
    modifiers: () => {
      if (!sameModifiers(held, mods)) held = { ...mods };
      return held;
    },
    subscribe: listeners.subscribe,
    release,
    attach: (target, options = {}) => {
      const skipInEditable = options.skipInEditable ?? true;
      const claims = createClaims(new Set(options.preventDefault ?? []));
      const apple = isApplePlatform();

      const onKeyDown = (event: Event) => {
        const e = event as KeyboardEvent;
        const skipped = skipInEditable && isEditableTarget(e.target);
        claims.press(e, skipped);
        if (skipped) return;
        let changed = reconcile(e, apple);
        const id = idOf(e);
        if (!down.has(id)) {
          down.set(id, fold(e.key));
          if (e.code) codeSet.add(e.code);
          changed = true;
        }
        if (e.code && !e.repeat && !presses.has(e.code)) {
          presses.add(e.code);
          changed = true;
        }
        if (changed) notify();
      };

      const onKeyUp = (event: Event) => {
        const e = event as KeyboardEvent;
        claims.lift(e);
        let changed = reconcile(e, apple);
        changed = remove(idOf(e)) || changed;
        if (changed) notify();
      };

      const onVisibility = () => {
        if (document.hidden) release();
      };

      const onFocusOut = (event: Event) => {
        const next = (event as FocusEvent).relatedTarget;
        if (!(next instanceof Node) || !(target as HTMLElement).contains(next)) release();
      };

      // A blur listener of its own: `addEventListener` folds one already added, so a shared
      // `release` would leave with whichever attachment detached first.
      const on: Array<[EventTarget, string, EventListener]> = [
        [target, 'keydown', onKeyDown],
        [target, 'keyup', onKeyUp],
        [window, 'blur', () => release()],
        [document, 'visibilitychange', onVisibility],
        ...(target !== window ? [[target, 'focusout', onFocusOut] as [EventTarget, string, EventListener]] : []),
      ];
      for (const [t, type, fn] of on) t.addEventListener(type, fn);
      return () => {
        for (const [t, type, fn] of on) t.removeEventListener(type, fn);
        release();
      };
    },
  };
  return state;
}
