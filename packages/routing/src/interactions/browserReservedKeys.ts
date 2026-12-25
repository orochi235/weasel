/**
 * Key chords a major browser or the desktop under it takes before a page can:
 * reload, devtools, tab and window commands, menu accelerators. A binding on
 * one never fires for some users, so kit defaults steer clear of them.
 *
 * `mod` is Cmd on macOS and Ctrl elsewhere, as in a `KeySpec`; `ctrl` is the Ctrl key on every
 * platform, so off a Mac it and `mod` are one key. The list is
 * the union across Chrome, Safari, Firefox and Edge on macOS, Windows and
 * Linux, and errs toward listing a chord.
 */
import { isApplePlatform, matchKey, type KeySpec } from '@weasel-js/gestures';
import { getOwn } from '@weasel-js/registry';
import { usKeysTyping } from './layoutKeys';

/** One reserved chord, and what takes it. */
export interface ReservedChord {
  key: string;
  mod?: boolean;
  /** The Ctrl key itself: beside Cmd on a Mac, the same key as `mod` elsewhere. */
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
  /** The Windows or Super key, in chords taken off Apple platforms; on one, Meta is `mod`. */
  meta?: boolean;
  /** Taken only on Apple platforms (`'apple'`) or only off them (`'other'`). Absent, taken everywhere. */
  platform?: 'apple' | 'other';
  /** Who takes it, for a message. */
  use: string;
}

const chord = (keys: string | readonly string[], mods: Omit<ReservedChord, 'key' | 'use'>, use: string): ReservedChord[] =>
  [...keys].map((key) => ({ key, ...mods, use }));

const cycle = (
  keys: readonly string[], mods: Omit<ReservedChord, 'key' | 'use' | 'shift'>, use: string,
  reverseKeys = keys,
): ReservedChord[] => [...chord(keys, mods, use), ...chord(reverseKeys, { ...mods, shift: true }, use)];

/** Every chord the module's header describes, one entry per key. */
export const BROWSER_RESERVED_CHORDS: readonly ReservedChord[] = [
  ...chord('nqtwlrpmh', { mod: true }, 'new window, quit, new or close tab, address bar, reload, print, minimize, hide'),
  ...chord('ntwrbop', { mod: true, shift: true }, 'private window (N, or P in Firefox), reopen or close tab, hard reload, bookmarks, bookmark manager'),
  ...chord('ijck', { mod: true, shift: true }, 'devtools, console and inspector on Windows and Linux; Firefox Browser and Web Console'),
  ...chord('ijcukbrlemhdwfn', { mod: true, alt: true }, 'devtools, console, inspector, view source, bookmarks, reload from origin, downloads, empty caches, minimize all, hide others, Dock, close all, search field'),
  ...chord('fevsbthd', { alt: true, platform: 'other' }, 'menu accelerators and address bar on Windows and Linux'),
  ...chord('ita', { alt: true, shift: true }, 'feedback, toolbar focus and accessibility commands'),
  { key: 'escape', mod: true, platform: 'other', use: 'the Start menu on Windows' },
  ...cycle(['tab'], { ctrl: true }, 'next and previous tab'),
  ...chord(['pagedown', 'pageup'], { ctrl: true }, 'next and previous tab'),
  ...cycle(['tab'], { mod: true, platform: 'apple' }, 'the app switcher on macOS'),
  ...cycle(['tab'], { alt: true, platform: 'other' }, 'the window switcher on Windows and Linux'),
  ...chord(['arrowleft', 'arrowright'], { mod: true, alt: true, platform: 'apple' }, 'next and previous tab on macOS'),
  ...chord('fq', { mod: true, ctrl: true, platform: 'apple' }, 'full screen and lock screen on macOS'),
  ...chord('123456789', { mod: true }, 'select a tab by its number'),
  ...chord(['arrowleft', 'arrowright'], { alt: true, platform: 'other' }, 'back and forward on Windows and Linux'),
  ...chord('[]', { mod: true, platform: 'apple' }, 'back and forward on macOS'),
  ...chord('[]{}', { mod: true, shift: true, platform: 'apple' }, 'previous and next tab on macOS'),
  ...chord(['f5'], {}, 'reload'),
  ...chord(['f5'], { mod: true, platform: 'other' }, 'hard reload on Windows and Linux'),
  ...chord(['f5'], { shift: true }, 'hard reload'),
  ...chord(['f11'], { platform: 'other' }, 'full screen on Windows and Linux'),
  ...chord(['f12'], {}, 'devtools'),
  ...chord(['f4'], { alt: true, platform: 'other' }, 'close the window on Windows and Linux'),
  ...chord(['f4'], { mod: true, platform: 'other' }, 'close the tab on Windows and Linux'),
  ...chord(['escape'], { mod: true, shift: true, platform: 'other' }, 'the Windows Task Manager'),
  ...chord(['escape'], { shift: true, platform: 'other' }, "Chrome's task manager on Windows and Linux"),
  ...chord(['delete'], { mod: true, shift: true, platform: 'other' }, 'clear browsing data on Windows and Linux'),
  ...chord(['backspace'], { mod: true, shift: true, platform: 'apple' }, 'clear browsing data on macOS'),
  ...chord('345#$%', { mod: true, shift: true, platform: 'apple' }, 'screenshots on macOS'),
  ...chord([' '], { mod: true, platform: 'apple' }, 'Spotlight on macOS'),
  ...cycle(['`'], { mod: true, platform: 'apple' }, 'cycling the windows of an app on macOS', ['`', '~']),
  ...chord(['escape'], { mod: true, alt: true, platform: 'apple' }, 'Force Quit on macOS'),
  ...chord([' '], { alt: true, platform: 'other' }, 'the window menu on Windows and Linux'),
  ...chord([' '], { ctrl: true, platform: 'apple' }, 'switching input sources on macOS'),
  ...chord([' '], { mod: true, ctrl: true, platform: 'apple' }, 'the emoji and symbols viewer on macOS'),
  ...chord(['arrowleft', 'arrowright', 'arrowup', 'arrowdown'], { ctrl: true, platform: 'apple' }, 'moving between spaces, Mission Control and App Exposé on macOS'),
  ...chord(['f11'], { platform: 'apple' }, 'Show Desktop on macOS'),
  ...chord(['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'], { ctrl: true, platform: 'apple' }, 'keyboard access and moving focus to the menu bar, Dock, windows, toolbar and status menus on macOS'),
  ...chord([' '], { ctrl: true, alt: true, platform: 'apple' }, 'the next input source on macOS'),
  ...chord([' '], { mod: true, alt: true, platform: 'apple' }, 'the Finder search window on macOS'),
  ...chord('34#$', { mod: true, ctrl: true, shift: true, platform: 'apple' }, 'screenshots to the clipboard on macOS'),
  ...chord(['f5'], { mod: true, platform: 'apple' }, 'VoiceOver on macOS'),
  ...chord(['f5'], { mod: true, alt: true, platform: 'apple' }, 'the accessibility shortcuts panel on macOS'),
  ...chord('/?', { mod: true, shift: true, platform: 'apple' }, 'the Help menu search on macOS'),
  { key: 'q', mod: true, shift: true, platform: 'apple', use: 'log out on macOS' },
  { key: 'q', mod: true, shift: true, platform: 'other', use: 'quit Chrome on Windows and Linux' },
  ...chord('abcdefghijklmnopqrstuvwxyz0123456789 ,.;=+-', { meta: true, platform: 'other' }, 'Windows and Super key commands of the desktop'),
  ...chord(['tab', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'home', 'printscreen', 'pause'], { meta: true, platform: 'other' }, 'Windows and Super key window commands'),
  ...chord(['s', 'm', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'], { meta: true, shift: true, platform: 'other' }, 'Windows and Super key snipping and window moves'),
  ...chord(['d', 'f4', 'arrowleft', 'arrowright', 'enter', 'o'], { meta: true, ctrl: true, platform: 'other' }, 'Windows and Super key virtual desktops, Narrator and the on-screen keyboard'),
];

const lower = (k: string | readonly string[]): string[] => (typeof k === 'string' ? [k] : [...k]).map((x) => x.toLowerCase());

/** Whether a modifier policy can be satisfied with the modifier held (`true`)
 *  or released (`false`). */
const allows = (policy: boolean | 'optional' | undefined, held: boolean): boolean =>
  policy === 'optional' || (policy === true) === held;

/** The US-layout key each physical code that is not `Key?`, `Digit?` or `Numpad?` types. */
const CODE_KEYS: Readonly<Record<string, string>> = {
  BracketLeft: '[', BracketRight: ']', Backquote: '`', Space: ' ', Minus: '-', Equal: '=', Comma: ',',
  Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'",
};

/** The key a physical `code` names, read case-sensitively as the key matcher compares codes (`KeyR` is `r`); none
 *  for a code no keyboard reports, such as `keyr`, which fires nothing. */
const codeKey = (code: string): string | undefined =>
  getOwn(CODE_KEYS, code) ?? /^(?:Key|Digit|Numpad)(.)$/.exec(code)?.[1]?.toLowerCase() ?? (/^[A-Z]/.test(code) ? code.toLowerCase() : undefined);

/** Additional keys a spec fires on: a non-Latin letter as the US-layout keys it is typed on, and each
 *  `code` as the US-layout key it names. */
const alternateKeysOf = (spec: KeySpec): string[] => [
  ...lower(spec.key).flatMap(usKeysTyping),
  ...(spec.code === undefined ? [] : (typeof spec.code === 'string' ? [spec.code] : [...spec.code]).flatMap((c) => codeKey(c) ?? [])),
];

type Policy = boolean | 'optional' | undefined;

/** The stronger of two policies on one key, as `matchModifiers` folds `mod` into it. */
const stronger = (a: Policy, b: Policy): Policy =>
  a === true || b === true ? true : a === 'optional' || b === 'optional' ? 'optional' : false;

/** The first reserved chord `spec` can fire on, on an Apple platform or not (default: this one), or
 *  `null` when none. `mod` and the key it stands for there (Meta on Apple, Ctrl elsewhere) are one
 *  key, as in `matchModifiers`. Off Apple, Meta is the Windows or Super key the desktop keeps. */
export function browserReservedChord(spec: KeySpec, apple = isApplePlatform()): ReservedChord | null {
  const keys = alternateKeysOf(spec);
  const m = spec.mods ?? {};
  const mod = stronger(m.mod, apple ? m.meta : m.ctrl);
  for (const c of BROWSER_RESERVED_CHORDS) {
    if (!(matchKey(c.key, spec.key) || keys.includes(c.key)) || c.platform === (apple ? 'other' : 'apple')) continue;
    const mods = apple
      ? allows(mod, c.mod === true) && allows(m.ctrl, c.ctrl === true)
      : allows(mod, c.mod === true || c.ctrl === true) && allows(m.meta, c.meta === true);
    if (mods && allows(m.alt, c.alt === true) && allows(m.shift, c.shift === true)) return c;
  }
  return null;
}
