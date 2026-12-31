import {
  isPrefLeaf,
  isPrefSection,
  type PrefGroup,
  type PrefLeaf,
  type PrefObject,
  type PrefSection,
  prefChildrenOf,
  prefSchemaHolding,
  prefSectionLeaves,
} from '@weasel-js/prefs';
import { createPart } from '@weasel-js/registry';
import type { ConfigLeafSchema } from './leaves';
import {
  configSegments,
  configValueAt,
  hasConfigPath,
  isConfigPathUnder,
  isRecord,
  ownAt,
  schemaNodeAt,
  setOwn,
  withConfigValueAt,
} from './path';
import type { ConfigPathWrite } from './types';

/** Every leaf of `children` with the path its value is held at: a segment per key under a group, nothing for a
 *  section, so a section schema's leaves sit at their own whole keys, through any nested sections. */
export function* leavesUnder(
  children: Readonly<Record<string, PrefLeaf | PrefGroup | PrefSection>>,
  at: string,
): Generator<[string, PrefLeaf]> {
  for (const [key, child] of Object.entries(children)) {
    if (isPrefLeaf(child)) yield [at === '' ? key : `${at}.${key}`, child];
    else if (isPrefSection(child)) yield* leavesUnder(child.members, at);
    else yield* leavesUnder(child.children, at === '' ? key : `${at}.${key}`);
  }
}

/** Whether a write to `path` belongs to the schema `resolved` is drawn over: no leaf of its own holds the
 *  value there, and one of that schema does. */
export function writesOver(resolved: ConfigLeafSchema, path: string): boolean {
  const { over, group } = resolved;
  if (over === undefined) return false;
  // Asked the other way round, `over` comes back only where a leaf of it holds the path.
  return (
    prefSchemaHolding(group, path, over) === over && prefSchemaHolding(over, path, group) === over
  );
}

/**
 * The paths a config drawn over another schema holds values of that schema alone at, as {@link writesOver} decides:
 * each leaf of `over`, and each field of an `over` object leaf whose path the trial holds too, kept where that
 * schema answers for it. A path where the trial has a group of its own stays the trial's. Listed from the schema, so
 * no config value is ever walked to find them.
 */
export const overOnlyPathsOf = createPart((resolved: ConfigLeafSchema): readonly string[] => {
  const { over, group } = resolved;
  if (over === undefined) return [];
  const out: string[] = [];
  const visit = (path: string, leaf: PrefLeaf): void => {
    const own = schemaNodeAt(group, path);
    if (own !== undefined && !isPrefLeaf(own)) return;
    if (writesOver(resolved, path)) out.push(path);
    else if (leaf.kind === 'object') {
      for (const [key, field] of prefSectionLeaves(prefChildrenOf(leaf as PrefObject)))
        visit(`${path}.${key}`, field);
    }
  };
  for (const [path, leaf] of leavesUnder(isPrefSection(over) ? over.members : over.children, ''))
    visit(path, leaf);
  return out;
});

/** Whether a node of the trial's own describes the value at `path`: a group there, or a leaf holding it. */
function ownDescribes(resolved: ConfigLeafSchema, path: string): boolean {
  if (schemaNodeAt(resolved.group, path) !== undefined) return true;
  return (
    resolved.over === undefined ||
    prefSchemaHolding(resolved.group, path, resolved.over) === resolved.group
  );
}

/**
 * `config` without the values {@link overOnlyPathsOf} lists, copying only the records on the way to each. A record
 * the removal empties reads as absent too, where no node of the trial's own describes it. Only those paths are
 * followed, so a ring in the config is never entered.
 */
export function withoutOverOnly(
  resolved: ConfigLeafSchema,
  config: Record<string, unknown>,
): Record<string, unknown> {
  let out = config;
  for (const path of overOnlyPathsOf(resolved)) {
    out = dropped(out, configSegments(path), '', resolved);
  }
  return out;
}

function dropped(
  record: Record<string, unknown>,
  segments: readonly string[],
  at: string,
  resolved: ConfigLeafSchema,
): Record<string, unknown> {
  const [head, ...rest] = segments;
  if (head === undefined || !Object.hasOwn(record, head)) return record;
  const path = at === '' ? head : `${at}.${head}`;
  let next: Record<string, unknown> | undefined;
  if (rest.length > 0) {
    const child = ownAt(record, head);
    if (!isRecord(child)) return record;
    const kept = dropped(child, rest, path, resolved);
    if (kept === child) return record;
    if (Object.keys(kept).length > 0 || ownDescribes(resolved, path)) next = kept;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (key !== head) setOwn(out, key, ownAt(record, key));
    else if (next !== undefined) setOwn(out, key, next);
  }
  return out;
}

/** A write of `value` at `path`, as the trial's part of it and a write for each setting of the lab's `over` it holds:
 *  a panel's config holds both, so a write of the whole config, or of a group, names both. */
export function ownedParts(schema: ConfigLeafSchema, write: ConfigPathWrite): ConfigPathWrite[] {
  const { path, value } = write;
  if (!isRecord(value) || writesOver(schema, path)) return [write];
  const whole: Record<string, unknown> =
    path === '' ? value : withConfigValueAt({} as Record<string, unknown>, path, value);
  const shared = overOnlyPathsOf(schema).filter(
    (p) => p !== path && isConfigPathUnder(p, path) && hasConfigPath(whole, p),
  );
  if (shared.length === 0) return [write];
  const own = configValueAt(withoutOverOnly(schema, whole), path);
  return [
    ...(own === undefined ? [] : [{ path, value: own }]),
    ...shared.map((p) => ({ path: p, value: configValueAt(whole, p) })),
  ];
}
