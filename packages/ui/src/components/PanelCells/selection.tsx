import { createContext } from 'react';
import { getOwn } from '@weasel-js/registry';
import { isPrefLeaf, pairRuns, prefChildrenOf, prefVariantsOf, prefDrawsAsBox, prefSectionLeaves, type PrefLeaf, type PrefObject, type PrefUnion } from '@weasel-js/prefs';
import { GroupTabs, type GroupTab } from '../Prefs/pane/GroupTabs';
import { pathWithin, useHeldTab, type PrefMarks } from '../Prefs/schemaReads/selection';
import { readoutUnder } from '../Prefs/leafDrawing/readout';
import { isFlagLeaf } from './cells';
import type { LeafPlace } from '../PrefsSource/rendererOf';
import { isPanelSection, panelLeafKey, panelLeafPlace, panelOwnRows, type PanelRow, type PanelSection } from './model';
import type { LeafRenderer } from './renderContext';

/** What a panel marks while it draws, and the one of those it brings into view. */
export interface PanelMarks extends PrefMarks {
  lead?: string | null;
  /** The mark `lead` was resolved from, as asked: a tab holding it opens before one holding only `lead`. */
  asked?: string | null;
}

/** What a tab strip of a panel compares to see a mark arrive: the mark as asked as well as the row it resolves to,
 *  since both fields of a pair resolve to the one row. */
export const panelMarkArrival = ({ lead, asked }: PanelMarks): string | null =>
  (lead == null && asked == null ? null : `${lead ?? ''}\0${asked ?? ''}`);

/** The marks of the panel a leaf is drawn in, for a leaf that draws rows of its own. */
export const PanelMarksContext = createContext<PanelMarks>({});

/** The key of the variant the union leaf at `path` draws the fields of, or null where it draws none: its targets
 *  hold different variants. */
export type PanelVariantAt = (path: string, leaf: PrefUnion) => string | null;

/** The fields `leaf` at `path` draws as rows: an object leaf's, or a union's drawn variant's, a readout where `leaf`
 *  is one. */
function drawnFields(leaf: PrefLeaf, path: string, variantAt: PanelVariantAt | undefined): PrefObject | undefined {
  if (leaf.kind === 'object') return leaf as PrefObject;
  if (leaf.kind !== 'union' || variantAt === undefined) return undefined;
  const key = variantAt(path, leaf as PrefUnion);
  const variant = key === null ? undefined : getOwn(prefVariantsOf(leaf as PrefUnion), key);
  return variant && readoutUnder(leaf, variant);
}

/**
 * The path a panel draws a row for when asked for `path`: one of `rows`, a field of an object leaf among them, or
 * the nearest of those `path` lies inside. Null when `rows` holds none. A row's `fields` is where its value lives,
 * where that is not its own path (an alias's target): its fields are drawn under its own path, and named under
 * either, the target's only where no row draws the target itself. A union's fields are those of the variant
 * `variantAt` says it draws, and it has none without it.
 */
export function panelShownPath(
  rows: Iterable<readonly [path: string, leaf: PrefLeaf, fields?: string]>, path: string, variantAt?: PanelVariantAt,
): string | null {
  let best: { shown: string; rank: number } | undefined;
  for (const [at, leaf, fields = at] of rows) {
    const shown = rowShown(at, leaf, fields, path, variantAt);
    if (shown !== undefined && (best === undefined || shown.rank > best.rank)) best = shown;
  }
  return best?.shown ?? null;
}

/**
 * What the row at `at` shows for `path`, ranked by the prefix it was reached through: a longer one wins, and of two
 * as long, the row drawn at that path over an alias of it. Its own path is tried first and kept where it reaches a
 * field; its target's is tried next; and the row itself answers where neither reaches one.
 */
function rowShown(at: string, leaf: PrefLeaf, fields: string, path: string, variantAt: PanelVariantAt | undefined): { shown: string; rank: number } | undefined {
  const tries = fields === at ? [at] : [at, fields];
  const within = tries.filter((by) => pathWithin(by, path));
  if (within.length === 0) return undefined;
  const rankOf = (by: string): number => by.length * 2 + (by === at ? 1 : 0);
  for (const by of within) {
    const shown = fieldShown(at, leaf, fields, by, path, variantAt);
    if (shown !== null) return { shown, rank: rankOf(by) };
  }
  return { shown: at, rank: rankOf(within[0]!) };
}

/** The field row of the row at `at` that `path` names through `by`, its own path or its target's: the row itself
 *  where `by` is `path`, and null where `path` reaches none of its fields. */
function fieldShown(at: string, leaf: PrefLeaf, fields: string, by: string, path: string, variantAt: PanelVariantAt | undefined): string | null {
  if (by === path) return at;
  const inner = drawnFields(leaf, fields, variantAt);
  if (inner === undefined) return null;
  const rowsIn = prefSectionLeaves(prefChildrenOf(inner)).map(([key, field]) => [`${at}.${key}`, field, `${fields}.${key}`] as const);
  return panelShownPath(rowsIn, at + path.slice(by.length), variantAt);
}

/** A run of `items` sharing one pair, as a bar draws it: each flag after the first of a run of them is drawn in the
 *  first's cell, and any other item in a cell of its own. */
function fuseFlags(
  items: readonly { key: string; at: LeafPlace; leaf: PrefLeaf }[], renderers: Record<string, LeafRenderer> | undefined, out: Map<string, string>,
): void {
  let first: string | null = null;
  for (const item of items) {
    if (!isFlagLeaf(item.leaf, item.at, renderers)) first = null;
    else if (first === null) first = item.key;
    else out.set(item.key, first);
  }
}

/**
 * Each field of the object leaf marked at `base` drawn in a row or a cell for another, by that other, as `ObjectLeaf`
 * draws them: a pair shares a row only within one run of neighboring fields, and in a bar only a run of paired
 * flags shares a cell. `held` is where the leaf's value lives, which a renderer is asked about.
 */
function sharedFields(
  leaf: PrefObject, base: string, held: string, renderers: Record<string, LeafRenderer> | undefined, out: Map<string, string>, variantAt?: PanelVariantAt,
): void {
  const walk = (members: PrefObject['children'], inBar: boolean): void => {
    let run: Array<readonly [string, PrefLeaf, string]> = [];
    const flush = (): void => {
      // A pair names its partners by where they live.
      for (const { items, pair } of pairRuns(run, ([, field, path]) => [path, field] as const)) {
        if (pair === undefined) continue;
        if (inBar) fuseFlags(items.map(([key, field, path]) => ({ key, at: { path }, leaf: field })), renderers, out);
        else for (const [key] of items) out.set(key, items[0]![0]);
      }
      for (const [key, field, path] of run) {
        const inner = drawnFields(field, path, variantAt);
        if (inner) sharedFields(inner, key, path, renderers, out, variantAt);
      }
      run = [];
    };
    for (const [key, child] of Object.entries(members)) {
      if (isPrefLeaf(child)) {
        // Drawn as `ObjectLeaf` draws it: a field of a readout object is a readout, and joins no flag bar.
        run.push([`${base}.${key}`, readoutUnder(leaf, child), `${held}.${key}`]);
        continue;
      }
      flush();
      walk(child.members, inBar || child.as === 'bar');
    }
    flush();
  };
  walk(prefChildrenOf(leaf), false);
}

/**
 * Each leaf that shares its row with others, by the leaf that row is drawn for: its first, as a cell a bar fuses
 * from several leaves stands for its first.
 */
function sharedRows(rows: readonly PanelRow[], renderers: Record<string, LeafRenderer> | undefined, variantAt?: PanelVariantAt): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of rows) {
    const first = panelLeafKey(row.leaves[0]!);
    for (const item of row.leaves) {
      if (row.leaves.length > 1) out.set(panelLeafKey(item), first);
      const inner = drawnFields(item.leaf, item.path, variantAt);
      if (inner) sharedFields(inner, panelLeafKey(item), item.path, renderers, out, variantAt);
    }
  }
  return out;
}

/**
 * Each flag a bar fuses into a cell with the flags before it, by the flag that cell is drawn for: the run's first;
 * and each field of an object leaf on the bar drawn in a row for another, as its popover draws them.
 */
function fusedFlags(rows: readonly PanelRow[], renderers: Record<string, LeafRenderer> | undefined, variantAt?: PanelVariantAt): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of rows) {
    if (row.pair !== undefined) fuseFlags(row.leaves.map((item) => ({ key: panelLeafKey(item), at: panelLeafPlace(item), leaf: item.leaf })), renderers, out);
    for (const item of row.leaves) {
      const inner = drawnFields(item.leaf, item.path, variantAt);
      if (inner) sharedFields(inner, panelLeafKey(item), item.path, renderers, out, variantAt);
    }
  }
  return out;
}

/** Whether a panel draws `section` under a heading of its own. */
export const sectionHeaded = (section: PanelSection): boolean =>
  section.name !== '' && section.as !== 'tab' && section.as !== 'fragment' && section.as !== 'bar';

/** Whether `selected` can name `section` by its key: it draws a heading, a tab, or a panel to carry the mark. */
export const sectionNamed = (section: PanelSection): boolean =>
  section.key !== '' && (section.as === 'tab' || prefDrawsAsBox(section.as) || sectionHeaded(section));

/** Every section of `sections`, those nested in them included, and whether it is drawn on a bar's line. */
function everySection(sections: readonly PanelSection[], inBar = false): Array<{ section: PanelSection; inBar: boolean }> {
  return sections.flatMap((section) => {
    const bar = inBar || section.as === 'bar';
    return [{ section, inBar: bar }, ...everySection(section.items.filter(isPanelSection), bar)];
  });
}

/**
 * What a panel of `sections` marks for `selected`, as the paths its elements carry: a row for a leaf, the one row
 * a pair's leaves share for any of them, the one cell a bar fuses from a run of flags, and a section
 * {@link sectionNamed} holds for its own key, at any depth. A path it draws nothing for is left out, a section on a
 * bar's line among them. `renderers` are the panel's, since a flag one of them draws joins no run. `variantAt` says
 * which variant a union draws, so a field of it is marked on its own row; without it a union is marked whole.
 */
export function panelMarkedPaths(
  sections: readonly PanelSection[], selected: readonly string[], renderers?: Record<string, LeafRenderer>, variantAt?: PanelVariantAt,
  draws?: (path: string) => boolean,
): string[] {
  const all = everySection(sections);
  const rowsIn = (bar: boolean): PanelRow[] => all.filter((at) => at.inBar === bar).flatMap((at) => panelOwnRows(at.section));
  const drawn = all.flatMap((at) => panelOwnRows(at.section)).flatMap((row) => row.leaves.map((item) => [panelLeafKey(item), item.leaf, item.path] as const));
  // A bar draws a cell a leaf, and no row for a pair to share.
  const shared = sharedRows(rowsIn(false), renderers, variantAt);
  const fused = fusedFlags(rowsIn(true), renderers, variantAt);
  const keys = new Set(all.filter((at) => !at.inBar && sectionNamed(at.section)).map((at) => at.section.key));
  const rowOf = (at: string): string => shared.get(at) ?? fused.get(at) ?? at;
  const drawnAt = drawnRow(drawn, rowOf, membersOf(shared, fused), draws, variantAt);
  const out = selected.flatMap((path) => {
    const at = panelShownPath(drawn, path, variantAt);
    if (at !== null) {
      const row = drawnAt(at);
      return row === null ? [] : [rowOf(row)];
    }
    return keys.has(path) ? [path] : [];
  });
  // A row marked twice keeps its last place, so the last mark's row stays the lead.
  return out.filter((path, i) => out.lastIndexOf(path) === i);
}

/** The leaves of each row or cell several share, by the leaf it is drawn for, that one first. */
function membersOf(...maps: ReadonlyArray<ReadonlyMap<string, string>>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const map of maps) {
    for (const [key, first] of map) {
      const members = out.get(first) ?? [first];
      if (!members.includes(key)) members.push(key);
      out.set(first, members);
    }
  }
  return out;
}

/**
 * The path a resolved mark lands on once what draws nothing is passed over: `at` where its row draws (a row several
 * leaves share draws while any of them does), else the row of the object field or leaf it lies inside, and null
 * where none draws. Everything draws without `draws`.
 */
function drawnRow(
  rows: ReadonlyArray<readonly [string, PrefLeaf, string]>, rowOf: (at: string) => string, members: ReadonlyMap<string, readonly string[]>,
  draws: ((path: string) => boolean) | undefined, variantAt: PanelVariantAt | undefined,
): (at: string) => string | null {
  if (draws === undefined) return (at) => at;
  return (start) => {
    let at: string | null = start;
    while (at !== null) {
      if (draws(at) || (members.get(rowOf(at)) ?? []).some(draws)) return at;
      const dot = at.lastIndexOf('.');
      const up: string | null = dot === -1 ? null : panelShownPath(rows, at.slice(0, dot), variantAt);
      at = up !== null && up.length < at.length ? up : null;
    }
    return null;
  };
}

/** Whether `section` holds `lead`: as its own key, a nested section's, a leaf inside it, or a field of one. */
export function sectionHolds(section: PanelSection, lead: string | null | undefined): boolean {
  if (lead == null) return false;
  return section.key === lead || section.items.some((item) =>
    isPanelSection(item) ? sectionHolds(item, lead) : item.leaves.some((leaf) => pathWithin(panelLeafKey(leaf), lead)));
}

/** One tab of a {@link PanelTabs} strip, and whether the panel's lead mark lies in it. */
export interface PanelTab extends GroupTab {
  holds: boolean;
}

/** A run of tab sections that opens the one holding the panel's lead mark, each time a mark arrives. */
export function PanelTabs({ tabs, marks, className }: { tabs: readonly PanelTab[]; marks: PanelMarks; className?: string }) {
  const [open, pick] = useHeldTab(tabs.map((t) => t.id), tabs.find((t) => t.holds)?.id, panelMarkArrival(marks));
  return <GroupTabs className={className} tabs={tabs} picked={open} onPick={pick} />;
}
