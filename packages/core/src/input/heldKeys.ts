import { foldKey } from '@weasel-js/gestures';
import { isOneChar } from '@weasel-js/registry';
import type { ModifierState } from '@weasel-js/routing';

const MODIFIERS = [
  ['shift', 'Shift'], ['ctrl', 'Control'], ['alt', 'Alt'], ['meta', 'Meta'],
] as const;

function modifierOf(id: string): keyof ModifierState | undefined {
  for (const [flag, key] of MODIFIERS) {
    if (id === ` ${key}` || id === `${key}Left` || id === `${key}Right`) return flag;
  }
  return undefined;
}

/** Whether Ctrl, Alt, or Meta is held by another key. */
export function isChord(e: KeyboardEvent): boolean {
  const own = modifierOf(idOf(e));
  return (e.ctrlKey && own !== 'ctrl') || (e.altKey && own !== 'alt') || (e.metaKey && own !== 'meta');
}

const sameModifiers = (a: ModifierState, b: ModifierState): boolean =>
  a.shift === b.shift && a.ctrl === b.ctrl && a.alt === b.alt && a.meta === b.meta;

const fold = (key: string): string => (isOneChar(key) ? foldKey(key) : key);
/** A key's entry in what is down: its code, or for a key with none, its key, which no code can equal. */
export const idOf = (e: KeyboardEvent): string => e.code || ` ${fold(e.key)}`;

const meaningful = (keyCode: number): boolean => keyCode !== 0 && keyCode !== 229;

export function matchingPresses(
  e: KeyboardEvent,
  has: (id: string) => boolean,
  codeless: ReadonlyMap<string, number>,
  release: boolean,
): readonly string[] {
  const id = idOf(e);
  if (e.code || has(id)) return has(id) ? [id] : [];
  if (meaningful(e.keyCode)) {
    const matches = [...codeless].filter(([, code]) => code === e.keyCode).map(([key]) => key);
    if (matches.length || !release) return matches;
  }
  return [...codeless.keys()];
}

export const ambiguousRepeat = (e: KeyboardEvent): boolean => !e.code && !meaningful(e.keyCode);
const list = (v: string | readonly string[]): readonly string[] => (typeof v === 'string' ? [v] : v);

/** What a key poll holds: the keys down, the presses not yet taken, and the modifiers. */
export type HeldKeys = ReturnType<typeof createHeldKeys>;

/** Nothing down. Each writer answers whether it changed anything. `apple`: Meta coming up, by its keyup or by its flag
 *  alone, releases what it swallowed. `raise`: the event's flags may mark a modifier held, and not only up. */
export function createHeldKeys() {
  // code → the folded key it produced when pressed
  const down = new Map<string, string>();
  const codeSet = new Set<string>();
  const presses = new Set<string>();
  const applied = new WeakSet<KeyboardEvent>();
  const mods: ModifierState = { shift: false, ctrl: false, alt: false, meta: false };
  let held: ModifierState = { ...mods };

  // A code-less entry's `keyCode` at its press, when it said one: 0 and 229 (IME) name no key.
  const keyCodes = new Map<string, number>();

  const remove = (code: string): boolean => {
    codeSet.delete(code);
    keyCodes.delete(code);
    return down.delete(code);
  };

  // A modifier's keyup can land in another window (alt-tab, cmd-tab), so trust
  // the flags every event carries over the keys we saw go down.
  const reconcile = (e: KeyboardEvent, apple: boolean, raise: boolean): boolean => {
    let changed = false;
    const flags: ModifierState = { shift: e.shiftKey, ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey };
    const metaUp = mods.meta && !flags.meta;
    for (const [m, key] of MODIFIERS) {
      if (mods[m] !== flags[m] && (raise || mods[m])) {
        mods[m] = flags[m];
        changed = true;
      }
      if (!flags[m]) {
        for (const id of [` ${key}`, `${key}Left`, `${key}Right`]) changed = remove(id) || changed;
      }
    }
    if (metaUp && apple) for (const id of [...down.keys()]) if (!modifierOf(id)) changed = remove(id) || changed;
    return changed;
  };

  return {
    isDown: (code: string | readonly string[]): boolean => list(code).some((c) => codeSet.has(c)),
    isKeyDown(key: string | readonly string[]): boolean {
      const want = new Set(list(key).map(fold));
      for (const k of down.values()) if (want.has(k)) return true;
      return false;
    },
    take(code: string | readonly string[]): boolean {
      let hit = false;
      for (const c of list(code)) hit = presses.delete(c) || hit;
      return hit;
    },
    codes: (): ReadonlySet<string> => codeSet,
    modifiers(): ModifierState {
      if (!sameModifiers(held, mods)) held = { ...mods };
      return held;
    },
    press(e: KeyboardEvent, apple: boolean, raise: boolean): boolean {
      let changed = reconcile(e, apple, raise);
      if (applied.has(e)) return changed;
      applied.add(e);
      const id = idOf(e);
      if (e.repeat && !down.has(id)) {
        const matches = matchingPresses(e, (key) => down.has(key), keyCodes, false);
        if (matches.length && !ambiguousRepeat(e)) return changed;
        for (const key of matches) changed = remove(key) || changed;
      }
      if (!down.has(id)) {
        down.set(id, fold(e.key));
        if (e.code) codeSet.add(e.code);
        else keyCodes.set(id, e.keyCode);
        changed = true;
      }
      if (e.code && !e.repeat && !presses.has(e.code)) {
        presses.add(e.code);
        changed = true;
      }
      return changed;
    },
    lift(e: KeyboardEvent, apple: boolean, raise: boolean): boolean {
      if (applied.has(e)) return reconcile(e, apple, raise);
      applied.add(e);
      const matches = matchingPresses(e, (key) => down.has(key), keyCodes, true);
      let changed = reconcile(e, apple, raise);
      for (const id of matches) changed = remove(id) || changed;
      return changed;
    },
    clear(): boolean {
      const changed = down.size > 0 || presses.size > 0 || mods.shift || mods.ctrl || mods.alt || mods.meta;
      down.clear();
      codeSet.clear();
      keyCodes.clear();
      presses.clear();
      mods.shift = mods.ctrl = mods.alt = mods.meta = false;
      return changed;
    },
  };
}
