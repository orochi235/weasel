import type { ShortcutGroup, ShortcutRow, ShortcutsDescription } from '@weasel-js/routing';
import {
  detectPlatform, formatShortcut, keyLegendsFromShortcut, MODIFIER_LABELS, SHORTCUT_LEADER_SEPARATOR, type Platform, type ShortcutInput,
} from '@weasel-js/gestures';
import { foldText } from '@weasel-js/registry';
import { keyLegendsFromFormatted } from '../Keycaps/keyLegendsFromFormatted';

/** The platform whose keys a sheet writes: macOS for `apple`, else this one, or Linux when this one is a Mac. */
export function sheetPlatform(apple: boolean): Platform {
  if (apple) return 'macos';
  const here = detectPlatform();
  return here === 'macos' ? 'linux' : here;
}

/** The names a shortcut's keys go by: as shown (`⇧`, `⌘`) and spelled out (`Shift`, `Cmd`), under every spelling a
 *  key lists (`/` and `?`), folded for comparing. */
function strokeNames(shortcut: Omit<ShortcutInput, 'leader'>, platform: Platform): string[] {
  const { key } = shortcut;
  const spellings = typeof key === 'string' || key.length === 0 ? [key] : key;
  return (['auto', 'text'] as const).flatMap((legend) => spellings.flatMap((spelling) =>
    (keyLegendsFromShortcut({ ...shortcut, key: spelling }, { platform, legend }) ?? []).map((k) => foldText(k.label))));
}

/** Each of `row`'s shortcuts as its strokes, its leaders' first, each the names of the keys pressed together in it;
 *  a leader's stroke goes by its keymap's label too, as the sheet shows it (`Loupe ▸ 2`). */
function keyStrokes(row: ShortcutRow, platform: Platform): Set<string>[][] {
  return row.shortcuts.map(({ leader = [], ...own }) => [
    ...leader.map((l) => new Set([...(l.shortcut ? strokeNames(l.shortcut, platform) : []), foldText(l.label)])),
    new Set(strokeNames(own, platform)),
  ]);
}

const LEADER_MARK = SHORTCUT_LEADER_SEPARATOR.trim();

/** Whether `folded` is part of a keymap path `row` shows: its keymaps' labels (`View ▸ Loupe`), or, written with the
 *  path's `▸`, the whole shortcut as the sheet shows it (`Loupe ▸ ⌘2`). */
function onShownPath(row: ShortcutRow, folded: string, platform: Platform): boolean {
  return row.shortcuts.some((s) => {
    if (!s.leader?.length) return false;
    if (foldText(s.leader.map((l) => l.label).join(SHORTCUT_LEADER_SEPARATOR)).includes(folded)) return true;
    return folded.includes(LEADER_MARK) && foldText(formatShortcut(s, { platform }) ?? '').includes(folded);
  });
}

/** Whether `part` ends in a `+` that only joins it to a key not typed yet. */
function joinerEnds(part: string): boolean {
  if (!part.endsWith('+')) return false;
  const before = [...part].at(-2);
  return before !== undefined && before !== '+' && !MODIFIER_LABELS.has(before);
}

/** A query as the chords it names, each the keys pressed together: split at spaces, each part's keys joined by `+`
 *  or a run of modifier glyphs (`⇧⌘Z`). A `+` joins keys, spaced or not, and ending a part it is ignored, as it is
 *  mid-typing (`Ctrl+`); it is the plus key alone in the query, after another `+` (`Ctrl++`, `Ctrl + +`), or after a
 *  modifier glyph, which a Mac writes with no `+` between (`⌘+`). */
function queryChords(query: string): string[][] {
  const q = query.trim();
  if (q === '+') return [[foldText(q)]];
  return q.replace(/\s*\+\s*/g, '+').split(/\s+/).filter((part) => part !== LEADER_MARK)
    .map((part) => (joinerEnds(part) ? part.slice(0, -1) : part))
    .map((part) => keyLegendsFromFormatted(part).map((k) => foldText(k.label)).filter((k) => k !== ''))
    .filter((chord) => chord.length > 0);
}

/** Whether `row` answers `query`: by its label, by a keymap path it shows, or by one of its shortcuts holding every
 *  chord the query names, each within one of its strokes. */
export function rowMatches(row: ShortcutRow, query: string, platform: Platform): boolean {
  const q = foldText(query.trim());
  if (q === '') return true;
  if (foldText(row.label).includes(q) || onShownPath(row, q, platform)) return true;
  const chords = queryChords(query);
  return chords.length > 0 && keyStrokes(row, platform).some((strokes) =>
    chords.every((chord) => strokes.some((names) => chord.every((k) => names.has(k)))));
}

/** `groups` holding only the rows `query` finds, and only the groups left with a row. */
export function filterGroups(groups: readonly ShortcutGroup[], query: string, platform: Platform): ShortcutGroup[] {
  return groups
    .map((g) => ({ ...g, rows: g.rows.filter((r) => rowMatches(r, query, platform)) }))
    .filter((g) => g.rows.length > 0);
}

/** A sheet's parts, each a run of groups, narrowed to `query`. The held keys are one group with no heading of its own. */
export function sheetParts(
  description: ShortcutsDescription, query: string, platform: Platform,
): { id: string; label: string; groups: ShortcutGroup[] }[] {
  const held: ShortcutGroup[] = description.held.length > 0 ? [{ id: 'held', label: '', rows: description.held }] : [];
  return [
    { id: 'tools', label: 'Tools', groups: filterGroups(description.tools, query, platform) },
    { id: 'commands', label: 'Commands', groups: filterGroups(description.commands, query, platform) },
    { id: 'held', label: 'Held keys', groups: filterGroups(held, query, platform) },
  ].filter((p) => p.groups.length > 0);
}
