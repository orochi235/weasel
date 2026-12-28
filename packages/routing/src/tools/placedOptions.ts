/** A tool's options as its host's prefs schema holds them: every option a node names by its path among the tool's own
 *  options (a number's bounds, a condition, an alias) named by where the schema keeps it. */
import { isPrefSection, type PrefAlias, type PrefBoundAt, type PrefCondition, type PrefGroup, type PrefLeaf, type PrefNumber, type PrefSection, type PrefTest } from '@weasel-js/prefs-schema';
import { prefConditionFieldsOf } from '@weasel-js/prefs-schema/internal';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import { joinedPath } from './optionPaths';

/** Where a node's options go. */
export interface OptionPlace {
  /** The schema path the option at a path among the tool's own is kept at, or `undefined` where the node, shared by
   *  several tools, has no one place for it. */
  at(path: string): string | undefined;
  /** The path of the group holding the node, among the tool's own options and in the schema. */
  group: string;
  placed: string;
}

/** `node`, held in `place`'s group under `key` by the tool and `placedKey` in the schema. */
export function placedNode(node: PrefLeaf | PrefGroup, place: OptionPlace, key: string, placedKey = key): PrefLeaf | PrefGroup | undefined {
  if ('kind' in node) {
    const placed = placedParts(node, place);
    return placed as unknown as PrefLeaf | undefined;
  }
  return placedGroup(node, { at: place.at, group: joinedPath(place.group, key), placed: joinedPath(place.placed, placedKey) });
}

/** `group`, itself the group `place` names. */
export function placedGroup(group: PrefGroup, place: OptionPlace): PrefGroup | undefined {
  const children = mapped(group.children, (child, key) => placedNode(child as PrefLeaf | PrefGroup, place, key));
  if (Object.keys(children).length === 0 && Object.keys(group.children).length > 0) return undefined;
  return { ...withConditions(group, place), children } as unknown as PrefGroup;
}

function mapped(held: object, each: (value: unknown, key: string) => unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(held)) {
    const placed = each(value, key);
    if (placed !== undefined) setOwn(out, key, placed);
  }
  return out;
}

/** A leaf, or a section of an object leaf's fields, with the leaves it holds placed too. */
function placedParts(node: object, place: OptionPlace, as?: 'object'): Record<string, unknown> | undefined {
  const out = withConditions(node, place);
  const kind = as ?? out.kind;
  if (kind === 'alias') {
    const of = place.at((node as PrefAlias).of);
    if (of === undefined) return undefined;
    out.of = of;
  }
  if (kind === 'number') {
    const { minAt, maxAt } = node as PrefNumber;
    if (minAt) out.minAt = placedBound(minAt, place);
    if (maxAt) out.maxAt = placedBound(maxAt, place);
  }
  const within = (field: 'children' | 'members' | 'variants', shape?: 'object'): void => {
    const children = out[field];
    if (isPlainObject(children)) out[field] = mapped(children, (child) => placedParts(child as object, place, shape));
  };
  if (isPrefSection(node as PrefSection)) {
    within('members');
    if (isPlainObject(out.members) && Object.keys(out.members).length === 0) return undefined;
  } else if (kind === 'object') within('children');
  else if (kind === 'union') within('variants', 'object');
  else if ((kind === 'list' || kind === 'map') && isPlainObject(out.item)) {
    const item = placedParts(out.item, place);
    if (item === undefined) return undefined;
    out.item = item;
  }
  return out;
}

/** `bound` reading each option from its place; no bound where it reads one with none, as each tool's own reading of
 *  that option still bounds the value it takes. */
function placedBound(bound: PrefBoundAt, { at }: OptionPlace): PrefBoundAt {
  return (read) => {
    let placeless = false;
    const value = bound((path) => {
      const to = at(path);
      placeless ||= to === undefined;
      return to === undefined ? undefined : read(to);
    });
    return placeless ? undefined : value;
  };
}

/** A copy of `node` with its conditions placed, less any that tests an option with no one place. */
function withConditions(node: object, place: OptionPlace): Record<string, unknown> {
  const out: Record<string, unknown> = { ...node };
  for (const key of prefConditionFieldsOf(node)) {
    const condition = getOwn(out, key) as PrefCondition | undefined;
    if (!condition) continue;
    const to = placedCondition(condition, place);
    if (to) setOwn(out, key, to);
    else delete out[key];
  }
  return out;
}

function placedCondition(condition: PrefCondition, place: OptionPlace): PrefCondition | undefined {
  if (condition.not) {
    const not = placedCondition(condition.not, place);
    return not && { not };
  }
  const parts = condition.all ?? condition.any;
  if (!parts) return placedTest(condition as PrefTest, place);
  const to = parts.map((part) => placedCondition(part, place));
  if (!to.every((part) => part !== undefined)) return undefined;
  return condition.all ? { all: to } : { any: to };
}

function placedTest(test: PrefTest, place: OptionPlace): PrefTest | undefined {
  if (test.from === 'item') return test;
  const inGroup = test.from === 'group';
  const path = place.at(inGroup ? joinedPath(place.group, test.path) : test.path);
  if (path === undefined) return undefined;
  if (inGroup && path === joinedPath(place.placed, test.path)) return test;
  const { from: _from, ...rest } = test;
  return { ...rest, path };
}
