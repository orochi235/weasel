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

/** A shortcut's stroke: the names of the keys pressed together in it, one set per spelling its key lists (`/`, `?`),
 *  each holding the keys as shown (`⇧`, `⌘`) and spelled out (`Shift`, `Cmd`), folded for comparing. A leader's
 *  stroke also goes by its keymap's label, whole (`zoom view`) and as an alternative of its own. */
interface Stroke {
  alternatives: Set<string>[];
  label?: string;
}

function spacedFold(s: string): string {
  return foldText(s.trim()).replace(/\s+/g, ' ');
}

function spellingAlternatives(shortcut: Omit<ShortcutInput, 'leader'>, platform: Platform): Set<string>[] {
  const { key } = shortcut;
  const spellings = typeof key === 'string' || key.length === 0 ? [key] : key;
  return spellings.map((spelling) => new Set((['auto', 'text'] as const).flatMap((legend) =>
    (keyLegendsFromShortcut({ ...shortcut, key: spelling }, { platform, legend }) ?? []).map((k) => foldText(k.label)))));
}

/** Each of `row`'s shortcuts as its strokes in the order they are pressed, its leaders' first. */
function keyStrokes(row: ShortcutRow, platform: Platform): Stroke[][] {
  return row.shortcuts.map(({ leader = [], ...own }) => [
    ...leader.map((l) => {
      const label = spacedFold(l.label);
      return { alternatives: [...(l.shortcut ? spellingAlternatives(l.shortcut, platform) : []), new Set([label])], label };
    }),
    { alternatives: spellingAlternatives(own, platform) },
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

/** A query segment as the chords it names, each the keys pressed together: split at spaces, each part's keys joined
 *  by `+` or a run of modifier glyphs (`⇧⌘Z`). A `+` joins keys, spaced or not, and ending a part it is ignored, as it
 *  is mid-typing (`Ctrl+`); it is the plus key alone in the segment, after another `+` (`Ctrl++`, `Ctrl + +`), or
 *  after a modifier glyph, which a Mac writes with no `+` between (`⌘+`). */
function segmentChords(segment: string): string[][] {
  if (segment === '+') return [[foldText(segment)]];
  return segment.replace(/\s*\+\s*/g, '+').split(/\s+/)
    .map((part) => (joinerEnds(part) ? part.slice(0, -1) : part))
    .map((part) => keyLegendsFromFormatted(part).map((k) => foldText(k.label)).filter((k) => k !== ''))
    .filter((chord) => chord.length > 0);
}

interface Segment {
  text: string;
  chords: string[][];
}

/** A query as its segments, split at the keymap path's `▸` before anything else is read, so a `+` beside one stays
 *  in its own segment (`Ctrl++ ▸ 2`). */
function querySegments(query: string): Segment[] {
  return query.split(LEADER_MARK).map((s) => s.trim()).filter((s) => s !== '')
    .map((s) => ({ text: spacedFold(s), chords: segmentChords(s) }));
}

const FOLDED_MODIFIERS: ReadonlySet<string> = new Set([...MODIFIER_LABELS].map(foldText));

function fits(chord: readonly string[], stroke: Stroke): boolean {
  return stroke.alternatives.some((names) => chord.every((k) => names.has(k)));
}

/** Each stroke `segment` can end on when it starts no earlier than `from`. It takes a leader's stroke by that keymap's
 *  whole label, or its chords take strokes in order, several in a row able to share one. A chord of modifiers alone
 *  is held through some stroke rather than pressed as a step, so it may fit any stroke from `from` on (`Ctrl L`). */
function segmentEnds(segment: Segment, strokes: readonly Stroke[], from: number): Set<number> {
  const ends = new Set<number>();
  strokes.forEach((s, i) => { if (i >= from && s.label === segment.text) ends.add(i); });
  const held = segment.chords.filter((c) => c.every((k) => FOLDED_MODIFIERS.has(k)));
  const pressed = segment.chords.filter((c) => !held.includes(c));
  const heldAt = (chord: readonly string[]) => strokes.findIndex((s, i) => i >= from && fits(chord, s));
  if (held.length > 0 && held.some((c) => heldAt(c) < 0)) return ends;
  if (pressed.length === 0) {
    if (held.length > 0) ends.add(heldAt(held[0]!));
    return ends;
  }
  const walk = (at: number, pos: number): void => {
    if (at === pressed.length) { ends.add(pos); return; }
    for (let i = pos; i < strokes.length; i++) if (fits(pressed[at]!, strokes[i]!)) walk(at + 1, i);
  };
  walk(0, from);
  return ends;
}

/** Whether `segments` take `strokes` in order from `from`, each segment after the `▸` before it on a later stroke. */
function segmentsFit(segments: readonly Segment[], strokes: readonly Stroke[], from: number): boolean {
  const [first, ...rest] = segments;
  if (first === undefined) return true;
  return [...segmentEnds(first, strokes, from)].some((end) => segmentsFit(rest, strokes, end + 1));
}

/** Whether `row` answers `query`: by its label, by a keymap path it shows, or by one of its shortcuts taking the
 *  query's segments and chords in the order its strokes are pressed. */
export function rowMatches(row: ShortcutRow, query: string, platform: Platform): boolean {
  const q = foldText(query.trim());
  if (q === '') return true;
  if (foldText(row.label).includes(q) || onShownPath(row, q, platform)) return true;
  const segments = querySegments(query);
  return segments.length > 0 && keyStrokes(row, platform).some((strokes) => segmentsFit(segments, strokes, 0));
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
