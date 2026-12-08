import { isPrefLeaf, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { freshId } from '@weasel-js/registry';
import { boundAction } from './boundAction';
import { headingLeaf } from './headingLeaf';
import { configValueAt, ownAt, setOwn } from './path';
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
   *  followed by any root node no section claimed. */
  group: PrefGroup;
  /** `config` renested to mirror `group` — the value tree `PrefsForm` takes. */
  values: Record<string, unknown>;
  /** The config path a path within `group` stands for. */
  pathAt: (railPath: string) => string;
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

/** A subtree with everything `showIf` or `hidden` rules out cut away, or null
 *  when that is all of it, with `config` renested to match. A group whose
 *  children all went is not a rail item the reader can open onto nothing.
 *
 *  A section declared inside the group becomes a group of its own there,
 *  which a pane draws as a headed subsection; its slug goes in `nested` under
 *  the group's config path, so `pathAt` can skip it. */
function prune(
  resolved: ResolvedConfig,
  group: PrefGroup,
  at: string,
  config: Record<string, unknown>,
  showHidden: boolean,
  nested: Set<string>,
  rowAt: ConfigVerdict['rowAt'],
): { group: PrefGroup; values: Record<string, unknown> } | null {
  const children: PrefGroup['children'] = {};
  const values: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(group.children)) {
    const path = at === '' ? key : `${at}.${key}`;
    if (!isRowVisible(resolved, path, config, showHidden, resolved.over)) continue;
    if (isPrefLeaf(child)) {
      setOwn(children, key, rowAt(path, child));
      setOwn(values, key, configValueAt(config, path));
      continue;
    }
    const kept = prune(resolved, child, path, config, showHidden, nested, rowAt);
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
  const taken = new Set(Object.keys(group.children));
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
 * An action's `run` is handed its config path, `config`, and `setConfig`, as
 * the panel hands them; one run with no `setConfig` given throws on writing.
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
  // An action runs as the panel runs it: told its config path, the config, and its writer.
  const rowAt = (path: string, leaf: PrefLeaf): PrefLeaf =>
    boundAction(verdict.rowAt(path, leaf), config, setConfig, path);
  // A root node no section claims stays loose under its own key, so no section's slug may take it.
  const sectioned = new Set(resolved.sections.flatMap((s) => (s.at === '' ? s.paths : [])));
  const rootKeys = Object.keys(resolved.group.children).filter((k) => !sectioned.has(k));

  for (const section of resolved.sections) {
    if (section.at !== '') continue;
    // Taken before what the section shows is known, so hiding one section never hands its slug to the next.
    const slug = slugOf(section.label, new Set([...slugs, ...rootKeys]));
    slugs.add(slug);
    const kept: PrefGroup['children'] = {};
    const held: Record<string, unknown> = {};
    for (const path of section.paths) {
      claimed.add(path);
      const child = ownAt(resolved.group.children, path) as
        | PrefGroup['children'][string]
        | undefined;
      if (!child || !isRowVisible(resolved, path, config, showHidden, resolved.over)) continue;
      if (isPrefLeaf(child)) {
        setOwn(kept, path, rowAt(path, child));
        setOwn(held, path, configValueAt(config, path));
      } else {
        const subtree = prune(resolved, child, path, config, showHidden, nested, rowAt);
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
    if (claimed.has(key) || !isRowVisible(resolved, key, config, showHidden, resolved.over))
      continue;
    if (isPrefLeaf(child)) {
      setOwn(children, key, rowAt(key, child));
      setOwn(values, key, configValueAt(config, key));
    } else {
      const subtree = prune(resolved, child, key, config, showHidden, nested, rowAt);
      if (!subtree) continue;
      setOwn(children, key, subtree.group);
      setOwn(values, key, subtree.values);
    }
  }

  const group: PrefGroup = { name: resolved.group.name, children };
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
  return { group, values, pathAt, disabledPaths: railPaths(verdict.disabled, group, pathAt) };
}

/** `paths`, config paths, as paths within `group`: each under the node drawn
 *  for the longest of its prefixes, which for a field is its leaf. */
function railPaths(
  paths: ReadonlySet<string>,
  group: PrefGroup,
  pathAt: (railPath: string) => string,
): ReadonlySet<string> {
  // Parents first, so a section's group, which stands for its parent's config path, never claims it.
  const drawn = new Map<string, string>();
  const visit = (node: PrefGroup, at: string): void => {
    for (const [key, child] of Object.entries(node.children)) {
      const rail = at === '' ? key : `${at}.${key}`;
      const config = pathAt(rail);
      if (!drawn.has(config)) drawn.set(config, rail);
      if (!isPrefLeaf(child)) visit(child, rail);
    }
  };
  visit(group, '');
  const out = new Set<string>();
  for (const path of paths) {
    for (let at = path; at !== ''; at = at.includes('.') ? at.slice(0, at.lastIndexOf('.')) : '') {
      const rail = drawn.get(at);
      if (rail === undefined) continue;
      out.add(rail + path.slice(at.length));
      break;
    }
  }
  return out;
}
