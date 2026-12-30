import { isApplePlatform } from './platform';
import { getOwn } from '@weasel-js/registry';
import type { ModifierKey } from '../grammar/routeGrammar';
import { eventKeyName } from '../grammar/keyRouteGrammar';
import { MODIFIER_OF_KEY } from '../grammar/modifierNames';

/** One key of a shortcut as a keyboard prints it. */
export interface KeyLegend {
  /** Glyph drawn for the key (modifier or key). */
  label: string;
  /** When true, the key may be held but is not required to trigger the action
   *  (e.g. an optional modifier). Defaults to false. */
  optional?: boolean;
  /** Whether the key is a modifier, whatever its label: a key sequence draws
   *  modifiers first, with no separator between them. Set on every legend this
   *  module makes for a modifier, and false for a key with a built-in modifier
   *  label. When omitted, a reader infers the kind from the label. */
  modifier?: boolean;
  /** What a screen reader says for the key, where its glyph reads badly. Left
   *  out, a keycap names the symbols it knows and reads any other label as written.
   *  This module sets it where the platform's name for a key is not the symbol's
   *  usual one: `⊞` is "Super" on Linux. */
  name?: string;
}

/** Detected (or overridden) platform. `'mod'` resolves to ⌘ on macOS,
 *  Ctrl on Windows / Linux. */
export type Platform = 'macos' | 'windows' | 'linux';

/** Visual form of a modifier or named-key label.
 *
 *  - `'auto'` (default): the per-entry, per-platform default — whatever
 *    label is actually printed on the physical key. macOS keys show the
 *    Apple glyphs (⌘ ⌥ ⌃ ⇧ ⎋ ↵ ⇥). Windows keys show Ctrl and Alt as
 *    text, while Shift shows ⇧, the Win key its logo (⊞), and the
 *    context-menu key ▤. Linux mirrors Windows with Super (⊞).
 *  - `'symbol'` forces a glyph wherever the key has one: Apple's on macOS,
 *    ISO/IEC 9995-7's elsewhere (⎈ Ctrl, ⎇ Alt, ⎋ Esc). A key with no
 *    symbol still falls back to text.
 *  - `'text'` always spells the label out (Cmd / Option / Esc / Enter). */
export type LegendStyle = 'auto' | 'symbol' | 'text';

/** A modifier to render, named platform-independently. */
export interface LogicalModSpec {
  name: ModifierKey;
  /** Marks this modifier as optional (may be held but isn't required).
   *  Forwarded as the resulting `KeyLegend.optional`. */
  optional?: boolean;
}

/** Options for {@link keyLegendsFromMods}. */
export interface KeyLegendOptions {
  /** Override OS detection. Defaults to {@link detectPlatform}. */
  platform?: Platform;
  /** Defaults to `'auto'`. Pass `'symbol'` or `'text'` to force a specific
   *  style regardless of platform. */
  legend?: LegendStyle;
  /** Labels that replace the platform and legend tables', by a modifier's
   *  logical name (`mod`, `shift`, `alt`, `ctrl`, `meta`) or a key's
   *  `KeyboardEvent.key` (`Escape`, `Home`, `z`): a whole keyboard's worth
   *  for a layout, a locale, or a keyboard of one's own. */
  labels?: KeyLabels;
}

/** Key labels by modifier name or `KeyboardEvent.key`. See {@link KeyLegendOptions.labels}. */
export type KeyLabels = Readonly<Record<string, string>>;

const MOD_BY_PLATFORM: Record<ModifierKey, Record<Platform, Record<LegendStyle, string>>> = {
  mod: {
    macos:   { auto: '⌘',    symbol: '⌘', text: 'Cmd' },
    windows: { auto: 'Ctrl', symbol: '⎈', text: 'Ctrl' },
    linux:   { auto: 'Ctrl', symbol: '⎈', text: 'Ctrl' },
  },
  shift: {
    macos:   { auto: '⇧', symbol: '⇧', text: 'Shift' },
    windows: { auto: '⇧', symbol: '⇧', text: 'Shift' },
    linux:   { auto: '⇧', symbol: '⇧', text: 'Shift' },
  },
  // Off macOS the symbols are ISO/IEC 9995-7's: ⎈ for Control, ⎇ for Alt.
  alt: {
    macos:   { auto: '⌥',   symbol: '⌥', text: 'Option' },
    windows: { auto: 'Alt', symbol: '⎇', text: 'Alt' },
    linux:   { auto: 'Alt', symbol: '⎇', text: 'Alt' },
  },
  ctrl: {
    macos:   { auto: '⌃',    symbol: '⌃', text: 'Control' },
    windows: { auto: 'Ctrl', symbol: '⎈', text: 'Ctrl' },
    linux:   { auto: 'Ctrl', symbol: '⎈', text: 'Ctrl' },
  },
  // Windows/Linux Meta has a recognized symbol on the physical key (⊞ Win
  // logo / Super logo), so `auto` shows it. Use `text` for Win / Super.
  meta: {
    macos:   { auto: '⌘', symbol: '⌘', text: 'Cmd' },
    windows: { auto: '⊞', symbol: '⊞', text: 'Win' },
    linux:   { auto: '⊞', symbol: '⊞', text: 'Super' },
  },
};

/** What a symbol is called where a platform's key goes by another name than the one a keycap gives the symbol. */
const NAME_BY_PLATFORM: Readonly<Record<Platform, Readonly<Record<string, string>>>> = {
  macos: {},
  windows: { '↵': 'Enter', '⌦': 'Delete' },
  linux: { '↵': 'Enter', '⌦': 'Delete', '⊞': 'Super' },
};

/** A label from the tables as a legend, named where `platform` has its own name for the symbol. */
function tableLegend(label: string, platform: Platform): KeyLegend {
  const name = getOwn(NAME_BY_PLATFORM[platform], label);
  return name === undefined ? { label } : { label, name };
}

/** Every label {@link keyLegendsFromMods} can produce, on any platform and legend. */
export const MODIFIER_LABELS: ReadonlySet<string> = new Set(
  Object.values(MOD_BY_PLATFORM).flatMap((byPlatform) =>
    Object.values(byPlatform).flatMap((byLegend) => Object.values(byLegend)),
  ),
);

/** The platform whose key legends to draw. Whether `mod` is ⌘ comes from
 *  `isApplePlatform`, the same read the dispatcher
 *  matches `mod` with, so a keycap names the key that fires. With no
 *  `navigator` (a server render) it answers `'macos'`, the kit's docs
 *  convention; an unrecognized browser reads as `'linux'`. */
export function detectPlatform(): Platform {
  if (typeof navigator === 'undefined' || !navigator) return 'macos';
  if (isApplePlatform()) return 'macos';
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const raw = nav.userAgentData?.platform || nav.platform || nav.userAgent || '';
  // `\b`: jsdom names its host OS in the user agent, and "darwin" ends in "win".
  return /\bwin/i.test(raw) ? 'windows' : 'linux';
}

/**
 * Map a list of **logical** modifiers (`'mod'`, `'shift'`, …) to **visual**
 * `KeyLegend`s appropriate for the current platform — `'mod'` means "Cmd on
 * Mac, Ctrl on Win/Linux".
 *
 * ```ts
 * <KeySequence
 *   keys={keyLegendsFromMods([{ name: 'mod' }, { name: 'shift', optional: true }])}
 * />
 * ```
 */
export function keyLegendsFromMods(
  mods: readonly LogicalModSpec[],
  opts: KeyLegendOptions = {},
): readonly KeyLegend[] {
  const platform = opts.platform ?? detectPlatform();
  const legend = opts.legend ?? 'auto';
  return mods.map((m) => {
    const own = opts.labels?.[m.name];
    const key = own === undefined ? tableLegend(MOD_BY_PLATFORM[m.name][platform][legend], platform) : { label: own };
    return m.optional ? { ...key, optional: true, modifier: true } : { ...key, modifier: true };
  });
}

/** Per-platform × per-legend table for named, non-modifier keys. `auto`
 *  is whatever's printed on the physical key for that platform. Arrows
 *  are universal symbols on every platform. */
const NAMED_KEY: Record<string, Record<Platform, Record<LegendStyle, string>>> = {
  Escape:      { macos: { auto: '⎋',    symbol: '⎋',        text: 'Esc' },       windows: { auto: 'Esc',       symbol: '⎋',       text: 'Esc' },       linux: { auto: 'Esc',       symbol: '⎋',       text: 'Esc' } },
  Enter:       { macos: { auto: '↵',    symbol: '↵',        text: 'Return' },    windows: { auto: 'Enter',     symbol: '↵',     text: 'Enter' },     linux: { auto: 'Enter',     symbol: '↵',     text: 'Enter' } },
  Return:      { macos: { auto: '↵',    symbol: '↵',        text: 'Return' },    windows: { auto: 'Enter',     symbol: '↵',     text: 'Enter' },     linux: { auto: 'Enter',     symbol: '↵',     text: 'Enter' } },
  Tab:         { macos: { auto: '⇥',    symbol: '⇥',        text: 'Tab' },       windows: { auto: 'Tab',       symbol: '⇥',       text: 'Tab' },       linux: { auto: 'Tab',       symbol: '⇥',       text: 'Tab' } },
  Space:       { macos: { auto: '␣',    symbol: '␣',        text: 'Space' },     windows: { auto: 'Space',     symbol: '␣',     text: 'Space' },     linux: { auto: 'Space',     symbol: '␣',     text: 'Space' } },
  ' ':         { macos: { auto: '␣',    symbol: '␣',        text: 'Space' },     windows: { auto: 'Space',     symbol: '␣',     text: 'Space' },     linux: { auto: 'Space',     symbol: '␣',     text: 'Space' } },
  Backspace:   { macos: { auto: '⌫',    symbol: '⌫',        text: 'Backspace' }, windows: { auto: 'Backspace', symbol: '⟵', text: 'Backspace' }, linux: { auto: 'Backspace', symbol: '⟵', text: 'Backspace' } },
  Delete:      { macos: { auto: '⌦',    symbol: '⌦',        text: 'Delete' },    windows: { auto: 'Delete',    symbol: '⌦',    text: 'Delete' },    linux: { auto: 'Delete',    symbol: '⌦',    text: 'Delete' } },
  // Context-menu key (the right-Ctrl-area key on Windows / Linux keyboards
  // with a ▤ icon). Mac has no equivalent; falls back to text 'Menu'.
  ContextMenu: { macos: { auto: 'Menu', symbol: 'Menu',     text: 'Menu' },      windows: { auto: '▤',         symbol: '▤',         text: 'Menu' },      linux: { auto: '▤',         symbol: '▤',         text: 'Menu' } },
  // Symbol mode only: Apple's arrows for Home, End, and the page keys, and
  // ISO/IEC 9995-7's symbols for the rest.
  Home:        { macos: { auto: 'Home',     symbol: '↖', text: 'Home' },   windows: { auto: 'Home',  symbol: '↖', text: 'Home' },   linux: { auto: 'Home',  symbol: '↖', text: 'Home' } },
  End:         { macos: { auto: 'End',     symbol: '↘', text: 'End' },    windows: { auto: 'End',   symbol: '↘', text: 'End' },    linux: { auto: 'End',   symbol: '↘', text: 'End' } },
  PageUp:      { macos: { auto: 'PgUp',     symbol: '⇞', text: 'PgUp' },   windows: { auto: 'PgUp',  symbol: '⇞', text: 'PgUp' },   linux: { auto: 'PgUp',  symbol: '⇞', text: 'PgUp' } },
  PageDown:    { macos: { auto: 'PgDn',     symbol: '⇟', text: 'PgDn' },   windows: { auto: 'PgDn',  symbol: '⇟', text: 'PgDn' },   linux: { auto: 'PgDn',  symbol: '⇟', text: 'PgDn' } },
  PrintScreen: { macos: { auto: 'PrtSc', symbol: '⎙', text: 'PrtSc' },  windows: { auto: 'PrtSc', symbol: '⎙', text: 'PrtSc' },  linux: { auto: 'PrtSc', symbol: '⎙', text: 'PrtSc' } },
  Insert:      { macos: { auto: 'Ins',   symbol: '⎀', text: 'Insert' }, windows: { auto: 'Ins',   symbol: '⎀', text: 'Insert' }, linux: { auto: 'Ins',   symbol: '⎀', text: 'Insert' } },
  ScrollLock:  { macos: { auto: 'ScrLk', symbol: '⇳', text: 'ScrLk' },  windows: { auto: 'ScrLk', symbol: '⇳', text: 'ScrLk' },  linux: { auto: 'ScrLk', symbol: '⇳', text: 'ScrLk' } },
  Pause:       { macos: { auto: 'Pause', symbol: '⎉', text: 'Pause' },  windows: { auto: 'Pause', symbol: '⎉', text: 'Pause' },  linux: { auto: 'Pause', symbol: '⎉', text: 'Pause' } },
  ArrowUp:     { macos: { auto: '↑',    symbol: '↑',        text: '↑' },         windows: { auto: '↑',         symbol: '↑',         text: '↑' },         linux: { auto: '↑',         symbol: '↑',         text: '↑' } },
  ArrowDown:   { macos: { auto: '↓',    symbol: '↓',        text: '↓' },         windows: { auto: '↓',         symbol: '↓',         text: '↓' },         linux: { auto: '↓',         symbol: '↓',         text: '↓' } },
  ArrowLeft:   { macos: { auto: '←',    symbol: '←',        text: '←' },         windows: { auto: '←',         symbol: '←',         text: '←' },         linux: { auto: '←',         symbol: '←',         text: '←' } },
  ArrowRight:  { macos: { auto: '→',    symbol: '→',        text: '→' },         windows: { auto: '→',         symbol: '→',         text: '→' },         linux: { auto: '→',         symbol: '→',         text: '→' } },
};

let graphemes: Intl.Segmenter | null | undefined;

/** Whether `key` is one character as a reader sees it, however many code points it takes (`'e\u0301'`). */
function isOneCharacter(key: string): boolean {
  graphemes ??= typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  if (!graphemes) return Array.from(key.normalize('NFC')).length === 1;
  const it = graphemes.segment(key)[Symbol.iterator]();
  return !it.next().done && !!it.next().done;
}

/** `key` upper-cased, or as it is where upper-casing makes it more than one character (`ß` to `SS`). */
function upperOne(key: string): string {
  const upper = key.toUpperCase();
  return isOneCharacter(upper) ? upper : key;
}

/** Each named or modifier key's name by its lowercase: the legend reads a key in any case, as the matcher does. */
const KEY_NAME_BY_LOWER: ReadonlyMap<string, string> = new Map(
  [...Object.keys(NAMED_KEY), ...Object.keys(MODIFIER_OF_KEY)].map((k) => [k.toLowerCase(), k]),
);

/**
 * Render a raw `KeyboardEvent.key` value as a platform-appropriate
 * `KeyLegend`. Named keys (Esc, Enter, Tab, Space, Backspace, Delete,
 * arrows) get the platform's conventional form, and a modifier key
 * (`Shift`, `Control`, `Alt`, `Meta`) the label {@link keyLegendsFromMods}
 * gives it. Named keys, `Esc` and `Space` among them, are read in any case,
 * as the matcher reads them. A key of one character, however many code
 * points it takes, passes through upper-cased where that is still one
 * character (`ß` stays `ß`); any other key as it is.
 *
 * ```ts
 * keyLegendFromKey('Escape', { platform: 'macos' })   // { label: '⎋' }
 * keyLegendFromKey('Escape', { platform: 'windows' }) // { label: 'Esc' }
 * keyLegendFromKey('p')                               // { label: 'P' }
 * ```
 *
 * Symbol mode off macOS draws ISO/IEC 9995-7's symbols where the key
 * has one, though Windows and Linux keyboards print the text form.
 */
export function keyLegendFromKey(
  raw: string,
  opts: KeyLegendOptions & { optional?: boolean } = {},
): KeyLegend {
  const platform = opts.platform ?? detectPlatform();
  const legend = opts.legend ?? 'auto';
  const key = eventKeyName(raw);
  const name = KEY_NAME_BY_LOWER.get(key.toLowerCase()) ?? key;
  const single = isOneCharacter(key);
  const override = getOwn(opts.labels, raw) ?? getOwn(opts.labels, key) ?? getOwn(opts.labels, name)
    ?? (single ? getOwn(opts.labels, key.toUpperCase()) ?? getOwn(opts.labels, key.toLowerCase()) : undefined);
  const mod = getOwn(MODIFIER_OF_KEY, name);
  if (mod) return keyLegendsFromMods([{ name: mod, optional: opts.optional }], override === undefined ? opts : { ...opts, labels: { [mod]: override } })[0]!;
  const entry = getOwn(NAMED_KEY, name);
  const made = override === undefined && entry
    ? tableLegend(entry[platform][legend], platform)
    : { label: override ?? (single ? upperOne(key) : key) };
  return {
    ...made,
    ...(MODIFIER_LABELS.has(made.label) && { modifier: false }),
    ...(opts.optional && { optional: true }),
  };
}
