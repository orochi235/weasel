import {
  isPrefLeaf,
  type PrefAlias,
  type PrefGroup,
  type PrefLeaf,
  prefValueOrDefault,
} from '@weasel-js/prefs';
import { freshId } from '@weasel-js/registry';
import { boundAction } from './boundAction';
import { headingLeaf } from './headingLeaf';
import { configLeafAt } from './leaves';
import { configValueAt, ownAt, schemaNodeAt, setOwn } from './path';
import {
  addressRail,
  namedPaths,
  railPathMap,
  railPathsOf,
  selectorsIn,
  withScopesMapped,
} from './railAddresses';
import { bareGroup, type ConfigVerdict, configVerdict } from './railConditions';
import type { ResolvedConfig } from './types';
import { isRowVisible } from './visible';

/**
 * A resolved schema rearranged so its sections are groups.
 *
 * `PrefsForm`'s rail navigates the schema tree — top-level groups are its
 * items, their group children indent under them. A resolved schema keeps its
 * sections beside the tree instead, so a flat schema's rail comes out as one
 * unnamed item however many headings the panel draws. This puts the sections
 * where the rail looks for them.
 */
export interface SectionTree {
  /** The rail's schema. Top-level children are the schema's root sections,
   *  followed by any root node no section claimed. It may hold a leaf the rail
   *  leaves out, marked `hidden`, at its own place: one a leaf drawn names, as
   *  an alias's target or a split's selector, so the name finds a leaf. */
  group: PrefGroup;
  /** `config` renested to mirror `group` — the value tree `PrefsForm` takes. `group` and `values` name each other's
   *  paths as the rail draws them: an alias's target and a split value's selector. */
  values: Record<string, unknown>;
  /** The config path a path within `group` stands for. */
  pathAt: (railPath: string) => string;
  /** The config value a value the form writes stands for: a split value keyed by a selector's rail path is keyed by
   *  its config path. Write it at `pathAt` of the path the form wrote. */
  configValueFor: (value: unknown) => unknown;
  /** The paths within `group` an `enableIf` disables, judged against the
   *  config: of leaves, of groups, and of fields inside a leaf, named as
   *  `applyPrefConditions` names them. Pass it as `PrefsForm`'s `disabledPaths`.
   *  `group` carries no condition the form could judge in its place, since
   *  one naming a config path would read `values`, where nothing is there. */
  disabledPaths: ReadonlySet<string>;
}

/**
 * Mark, among the leaves at `paths` in `children`, the one `heading` carries in its title row and no other, so a
 * form draws in a heading what the panel does: the leaf marked `.heading()`, or a first row repeating the heading.
 */
function markHeading(
  resolved: ResolvedConfig,
  heading: string,
  paths: readonly string[],
  at: string,
  children: PrefGroup['children'],
): void {
  const lifted = headingLeaf(resolved, heading, paths)?.path;
  for (const path of paths) {
    const key = at === '' ? path : path.slice(at.length + 1);
    const child = ownAt(children, key) as PrefGroup['children'][string] | undefined;
    if (!child || !isPrefLeaf(child)) continue;
    const marked = path === lifted;
    if ((child.heading === true) !== marked) setOwn(children, key, { ...child, heading: marked });
  }
}

/** A section label as an object key: no dots, since a dotted path is how every
 *  caller addresses a node, and a label is free to hold one; and never all
 *  digits, since an integer key is enumerated ahead of every other and would
 *  move the section out of its place. */
function slugOf(label: string, taken: ReadonlySet<string>): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'section';
  return freshId(/^\d+$/.test(base) ? `section-${base}` : base, taken, { from: 2, bare: true });
}

/**
 * The paths the rail leaves as they are, which a slug must not spell: each selector the schema admits, and each path
 * a leaf of it names that it holds no node at, one of `over`. Read from the schema alone, so no slug moves as
 * rows hide.
 */
function untranslatedPaths(resolved: ResolvedConfig): Set<string> {
  const named = new Set<string>();
  const visit = (group: PrefGroup): void => {
    for (const child of Object.values(group.children)) {
      if (isPrefLeaf(child)) namedPaths(child, named);
      else visit(child);
    }
  };
  visit(resolved.group);
  const out = new Set(resolved.group.admits ?? []);
  for (const path of named) if (schemaNodeAt(resolved.group, path) === undefined) out.add(path);
  return out;
}

/**
 * The config paths the leaves `shows` draws name, their targets' targets included where a target is itself an
 * alias: an alias's target, and a split's selectors, declared or in the value `config` holds.
 */
function namedByShown(
  resolved: ResolvedConfig,
  config: Record<string, unknown>,
  shows: (path: string) => boolean,
): Set<string> {
  const named = new Set<string>();
  const visit = (group: PrefGroup, at: string): void => {
    for (const [key, child] of Object.entries(group.children)) {
      const path = at === '' ? key : `${at}.${key}`;
      if (!shows(path)) continue;
      if (!isPrefLeaf(child)) {
        visit(child, path);
        continue;
      }
      namedPaths(child, named);
      selectorsIn(configValueAt(config, path), named);
    }
  };
  visit(resolved.group, '');
  for (const path of named) {
    const node = schemaNodeAt(resolved.group, path);
    if (node !== undefined && isPrefLeaf(node) && node.kind === 'alias')
      named.add((node as PrefAlias).of);
  }
  return named;
}

/** The keys of `paths` one step under `at`, the root where it is empty. */
function stepsUnder(paths: ReadonlySet<string>, at: string): string[] {
  const out: string[] = [];
  for (const path of paths) {
    if (at !== '' && !path.startsWith(`${at}.`)) continue;
    const [step = ''] = (at === '' ? path : path.slice(at.length + 1)).split('.');
    out.push(step);
  }
  return out;
}

/** A subtree with everything `drawn` leaves out cut away, or null
 *  when that is all of it, with `config` renested to match. A group whose
 *  children all went is not a rail item the reader can open onto nothing.
 *
 *  A section declared inside the group becomes a group of its own there,
 *  which a pane draws as a headed subsection; its slug goes in `nested` under
 *  the group's config path, so `pathAt` can skip it. No slug spells a step of a path in `untranslated`. */
function prune(
  resolved: ResolvedConfig,
  group: PrefGroup,
  at: string,
  config: Record<string, unknown>,
  drawn: (path: string) => boolean,
  nested: Set<string>,
  rowAt: ConfigVerdict['rowAt'],
  untranslated: ReadonlySet<string>,
): { group: PrefGroup; values: Record<string, unknown> } | null {
  const children: PrefGroup['children'] = {};
  const values: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(group.children)) {
    const path = at === '' ? key : `${at}.${key}`;
    if (!drawn(path)) continue;
    if (isPrefLeaf(child)) {
      setOwn(children, key, rowAt(path, child));
      setOwn(values, key, configValueAt(config, path));
      continue;
    }
    const kept = prune(resolved, child, path, config, drawn, nested, rowAt, untranslated);
    if (!kept) continue;
    setOwn(children, key, kept.group);
    setOwn(values, key, kept.values);
  }
  const sectioned = new Set(resolved.sections.filter((s) => s.at === at).flatMap((s) => s.paths));
  const loose = Object.keys(group.children)
    .map((key) => `${at}.${key}`)
    .filter((p) => !sectioned.has(p));
  if (group.name !== '' && group.as !== 'fragment')
    markHeading(resolved, group.name, loose, at, children);
  // Every key and every section's slug is taken whether or not it is showing, so a slug never moves as others hide.
  const taken = new Set([...Object.keys(group.children), ...stepsUnder(untranslated, at)]);
  for (const section of resolved.sections) {
    if (section.at !== at || at === '') continue;
    const slug = slugOf(section.label, taken);
    taken.add(slug);
    const keys = section.paths
      .map((p) => p.slice(at.length + 1))
      .filter((k) => Object.hasOwn(children, k));
    if (keys.length === 0) continue;
    nested.add(`${at}|${slug}`);
    // In place of its first member, so the subsection keeps the schema's order.
    const sectionChildren: PrefGroup['children'] = {};
    const sectionValues: Record<string, unknown> = {};
    for (const k of keys) {
      setOwn(sectionChildren, k, ownAt(children, k));
      setOwn(sectionValues, k, ownAt(values, k));
    }
    markHeading(resolved, section.label, section.paths, at, sectionChildren);
    const reordered: PrefGroup['children'] = {};
    const revalued: Record<string, unknown> = {};
    for (const [k, child] of Object.entries(children)) {
      if (k === keys[0]) {
        setOwn(reordered, slug, { name: section.label, children: sectionChildren });
        setOwn(revalued, slug, sectionValues);
      }
      if (keys.includes(k)) continue;
      setOwn(reordered, k, child);
      setOwn(revalued, k, ownAt(values, k));
    }
    replace(children, reordered);
    replace(values, revalued);
  }
  return Object.keys(children).length === 0
    ? null
    : { group: { ...bareGroup(group), children }, values };
}

function replace<V>(target: Record<string, V>, from: Record<string, V>): void {
  for (const k of Object.keys(target)) delete target[k];
  for (const [k, v] of Object.entries(from)) setOwn(target, k, v);
}

/** The writer an action drawn by a `sectionTree` given none is handed: one that says what is missing when used. */
function unwritable(path: string): never {
  throw new Error(
    `[labkit] an action wrote "${path}", but sectionTree was given no setConfig to write it with`,
  );
}

/**
 * Turn a resolved schema's root sections into the top level of a `PrefGroup`,
 * for `PrefsForm`'s rail layout.
 *
 * A section naming a group brings that group in whole, so it lands as an
 * indented rail item; a section naming a leaf drops it loose into the
 * section's own pane. A section declared inside a group becomes a group
 * inside it, which the pane draws as a headed subsection.
 *
 * An action's `run` is handed its config path, `config`, `setConfig`, and a
 * `read` of `config` that falls back to each setting's default, as the panel
 * hands them; one run with no `setConfig` given throws on writing.
 */
export function sectionTree(
  resolved: ResolvedConfig,
  config: Record<string, unknown>,
  showHidden = false,
  setConfig: (path: string, value: unknown) => void = unwritable,
): SectionTree {
  const children: PrefGroup['children'] = {};
  const values: Record<string, unknown> = {};
  const slugs = new Set<string>();
  const claimed = new Set<string>();
  const nested = new Set<string>();
  const verdict = configVerdict(resolved, config);
  const shown = new Map<string, boolean>();
  const shows = (path: string): boolean => {
    let held = shown.get(path);
    if (held === undefined) {
      held = isRowVisible(resolved, path, config, showHidden, resolved.over);
      shown.set(path, held);
    }
    return held;
  };
  // A leaf the rail would leave out is kept, hidden, where a leaf it draws names it, so the name has a leaf to find.
  const named = namedByShown(resolved, config, shows);
  const drawn = (path: string): boolean =>
    shows(path) ||
    ((named.has(path) || [...named].some((n) => n.startsWith(`${path}.`))) &&
      isRowVisible(resolved, path, config, true, resolved.over));
  // An action runs as the panel runs it: told its config path, the config, its writer, and a reader of the config
  // that answers a setting's default where nothing is held.
  const read = (at: string): unknown => {
    const held = configValueAt(config, at);
    const setting = configLeafAt(resolved, at);
    return setting === undefined ? held : prefValueOrDefault(setting, held);
  };
  const rowAt = (path: string, leaf: PrefLeaf): PrefLeaf => {
    const row = boundAction(verdict.rowAt(path, leaf), { config, setConfig, read, path });
    return shows(path) ? row : { ...row, hidden: true };
  };
  // A root node no section claims stays loose under its own key, so no section's slug may take it; nor may one spell
  // a path the rail leaves as it is, or that path would name the section.
  const sectioned = new Set(resolved.sections.flatMap((s) => (s.at === '' ? s.paths : [])));
  const untranslated = untranslatedPaths(resolved);
  const notSlugs = [
    ...Object.keys(resolved.group.children).filter((k) => !sectioned.has(k)),
    ...stepsUnder(untranslated, ''),
  ];

  for (const section of resolved.sections) {
    if (section.at !== '') continue;
    // Taken before what the section shows is known, so hiding one section never hands its slug to the next.
    const slug = slugOf(section.label, new Set([...slugs, ...notSlugs]));
    slugs.add(slug);
    const kept: PrefGroup['children'] = {};
    const held: Record<string, unknown> = {};
    for (const path of section.paths) {
      claimed.add(path);
      const child = ownAt(resolved.group.children, path) as
        | PrefGroup['children'][string]
        | undefined;
      if (!child || !drawn(path)) continue;
      if (isPrefLeaf(child)) {
        setOwn(kept, path, rowAt(path, child));
        setOwn(held, path, configValueAt(config, path));
      } else {
        const subtree = prune(resolved, child, path, config, drawn, nested, rowAt, untranslated);
        if (!subtree) continue;
        // A top-level group is a page unless it says otherwise; one level down it is a section unless it says so.
        const { as } = subtree.group;
        setOwn(kept, path, as === undefined ? { ...subtree.group, as: 'page' } : subtree.group);
        setOwn(held, path, subtree.values);
      }
    }
    if (Object.keys(kept).length === 0) continue;
    markHeading(resolved, section.label, section.paths, '', kept);
    setOwn(children, slug, { name: section.label, children: kept });
    setOwn(values, slug, held);
  }

  // Whatever no section claimed stays at the top level, where `prefRailItems`
  // gathers loose leaves into one item named for the root.
  for (const [key, child] of Object.entries(resolved.group.children)) {
    if (claimed.has(key) || !drawn(key)) continue;
    if (isPrefLeaf(child)) {
      setOwn(children, key, rowAt(key, child));
      setOwn(values, key, configValueAt(config, key));
    } else {
      const subtree = prune(resolved, child, key, config, drawn, nested, rowAt, untranslated);
      if (!subtree) continue;
      setOwn(children, key, subtree.group);
      setOwn(values, key, subtree.values);
    }
  }

  // The root keeps what it says of the whole schema, the selectors it admits among it.
  const group: PrefGroup = { ...bareGroup(resolved.group), children };
  const pathAt = (railPath: string): string => {
    const segs = railPath.split('.');
    const out: string[] = [];
    for (const [i, seg] of segs.entries()) {
      if (i === 0 && slugs.has(seg)) continue;
      if (nested.has(`${out.join('.')}|${seg}`)) continue;
      out.push(seg);
    }
    return out.join('.');
  };
  const toRail = railPathMap(group, pathAt);
  addressRail(group, values, toRail, config);
  const toConfig = (railPath: string): string | undefined => {
    const config = pathAt(railPath);
    return toRail(config) === railPath ? config : undefined;
  };
  return {
    group,
    values,
    pathAt,
    configValueFor: (value) => withScopesMapped(value, toConfig),
    disabledPaths: railPathsOf(verdict.disabled, toRail),
  };
}
