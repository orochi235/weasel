import type { ShortcutGroup, ShortcutRow, ShortcutsDescription } from '@weasel-js/routing';
import { detectPlatform, keyLegendsFromShortcut, type Platform, type ShortcutInput } from '@weasel-js/gestures';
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

/** The keys of each of `row`'s shortcuts, its leaders' included, every one under each name it goes by. */
function keyNames(row: ShortcutRow, platform: Platform): Set<string>[] {
  return row.shortcuts.map(({ leader = [], ...own }) =>
    new Set([...leader.flatMap((l) => strokeNames(l.shortcut, platform)), ...strokeNames(own, platform)]));
}

/** A query as the keys it names: split at spaces and `+`, a run of modifier glyphs split one per key (`⇧⌘Z`). A `+`
 *  joins keys, spaced or not, and ending the query it is ignored, as it is mid-typing (`Ctrl+`); it is the plus key
 *  only alone in the query or after another `+` (`Ctrl++`, `Ctrl + +`). */
function queryKeys(query: string): string[] {
  const q = query.trim();
  if (q === '+') return [foldText(q)];
  return q.replace(/\s*\+\s*/g, '+').split(/\s+/)
    .map((part) => (part.endsWith('+') && !part.endsWith('++') ? part.slice(0, -1) : part))
    .flatMap((part) => keyLegendsFromFormatted(part).map((k) => foldText(k.label)))
    .filter((k) => k !== '');
}

/** Whether `row` answers `query`: by its label, or by one of its keys naming every key the query names. */
export function rowMatches(row: ShortcutRow, query: string, platform: Platform): boolean {
  const q = foldText(query.trim());
  if (q === '') return true;
  if (foldText(row.label).includes(q)) return true;
  const wanted = queryKeys(query);
  return wanted.length > 0 && keyNames(row, platform).some((names) => wanted.every((k) => names.has(k)));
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
