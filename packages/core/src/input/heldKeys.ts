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

  /** Release the code-less press a keyup matching no key value belongs to, or all of them if `keyCode` cannot say. */
  const removeCodeless = (keyCode: number): boolean => {
    const loose = [...down.keys()].filter((id) => id.startsWith(' '));
    const same = loose.filter((id) => keyCodes.get(id) === keyCode);
    let changed = false;
    for (const id of same.length > 0 ? same : loose) changed = remove(id) || changed;
    return changed;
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
      if (!down.has(id)) {
        down.set(id, fold(e.key));
        if (e.code) codeSet.add(e.code);
        else if (meaningful(e.keyCode)) keyCodes.set(id, e.keyCode);
        changed = true;
      }
      if (e.code && !e.repeat && !presses.has(e.code)) {
        presses.add(e.code);
        changed = true;
      }
      return changed;
    },
    lift(e: KeyboardEvent, apple: boolean, raise: boolean): boolean {
      const changed = reconcile(e, apple, raise);
      if (applied.has(e)) return changed;
      applied.add(e);
      const id = idOf(e);
      return (e.code || down.has(id) ? remove(id) : removeCodeless(e.keyCode)) || changed;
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
