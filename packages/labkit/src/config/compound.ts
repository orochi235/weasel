import { type PrefLeaf, type PrefObject, type PrefUnion, prefTaggedAs } from '@weasel-js/prefs';
import type { PrefTagValue } from '@weasel-js/prefs-schema';
import { BaseNode, ValuelessNode } from './baseNode';
import { setOwn } from './path';
import { applyRules, builtinRules } from './rules';
import type { ConfigActionRun, ConfigNode, ConfigRule, LeafPatch, NodeValue } from './types';

/** A list leaf, built by `f.list`: strings, unless it was given what an entry is. */
export class ListNode<T = string> extends BaseNode<T[]> {
  readonly kind = 'list';

  /** Shown in an empty entry of a list of strings. */
  placeholder(placeholder: string): this {
    return this.ann({ placeholder });
  }

  /** The fewest and the most entries the list may hold. */
  count(min: number | undefined, max?: number): this {
    return this.ann({ minItems: min, maxItems: max });
  }
}

/** A button among the rows, built by `f.action`. Holds no value. */
export class ActionNode extends ValuelessNode {
  readonly kind = 'action';
}

/** A second row for another leaf, built by `f.alias`: it draws that leaf's control over that leaf's value, and
 *  holds none of its own. Its own `.showIf` and `.section` place it; `.label` and `.describe` rename it here. */
export class AliasNode extends ValuelessNode {
  readonly kind = 'alias';
}

/** A line of text among the rows, built by `f.label`. Holds no value; `.describe` adds the note under it. */
export class LabelNode extends ValuelessNode {
  readonly kind = 'label';
}

/** A rule between the rows, built by `f.separator`. Holds no value. */
export class SeparatorNode extends ValuelessNode {
  readonly kind = 'separator';
}

/** The node each leaf inside another's value was built from, so resolving a schema can run its rules over it again. */
const sources = new WeakMap<PrefLeaf, ConfigNode>();

/** A field, an item or a variant has no row of its own, so what only a row does has no place there. */
function refuseRowOptions(node: ConfigNode, key: string | undefined): void {
  const said = Object.entries(node.options)
    .filter(([, v]) => v !== undefined)
    .map(([k]) => k);
  if (said.length === 0) return;
  throw new Error(
    `[labkit] ${key === undefined ? 'an item' : `field "${key}"`} inside another leaf says ${said.map((k) => `.${k}`).join(', ')}, which only a row of its own has; write a condition as data (\`{ path, is }\`) and put the rest on the outer leaf`,
  );
}

/** `annotations`' fields, item and variants, each built again under `chain` where it was built by `itemLeaf`, and
 *  throwing on one whose kind `chain` cannot infer where `final`. */
export function innerLeaves(
  annotations: object,
  chain: readonly ConfigRule[],
  at: string,
  final = true,
): Record<string, unknown> {
  const again = (leaf: PrefLeaf, key: string | undefined, path: string): PrefLeaf => {
    const node = sources.get(leaf);
    return node ? itemLeaf(node, key, chain, path, final) : leaf;
  };
  const each = <L extends PrefLeaf>(
    record: Readonly<Record<string, L>>,
    pathOf: (key: string) => string,
  ): Record<string, L> => {
    const out: Record<string, L> = {};
    for (const [key, leaf] of Object.entries(record))
      setOwn(out, key, again(leaf, key, pathOf(key)) as L);
    return out;
  };
  const { children, item, variants } = annotations as {
    children?: Record<string, PrefLeaf>;
    item?: PrefLeaf;
    variants?: Record<string, PrefObject>;
  };
  const out: Record<string, unknown> = {};
  if (children) out.children = each(children, (key) => `${at}.${key}`);
  if (item) out.item = again(item, undefined, at);
  if (variants) out.variants = each(variants, () => at);
  return out;
}

/** A node as a leaf inside another's value: a list's or a map's item, an object's field, a union's variant, through
 *  the rule chain as a leaf of the schema is. Named for `key` where it has one and no label of its own. Built with
 *  only the built-in rules, a leaf whose kind they cannot infer stays provisional, with none, for the lab's rules to
 *  infer when its schema resolves (`final`), which throws where they cannot either. */
function itemLeaf(
  node: ConfigNode,
  key?: string,
  chain: readonly ConfigRule[] = builtinRules,
  path: string = key ?? '',
  final = false,
): PrefLeaf {
  refuseRowOptions(node, key);
  const seed: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node.annotations)) if (v !== undefined) setOwn(seed, k, v);
  if (node.kind !== null) seed.kind = node.kind;
  Object.assign(seed, innerLeaves(node.annotations, chain, path, final));
  const patch = applyRules(
    seed as LeafPatch,
    { key: key ?? '', path, default: node.default },
    chain,
  );
  if (patch.kind === undefined && final) {
    throw new Error(
      `[labkit] "${path}" is an f.value inside another leaf whose kind cannot be inferred from its default (${String(node.default)}) — declare it with a typed builder, or give the lab a rule for it`,
    );
  }
  const leaf = { ...patch, default: node.default } as PrefLeaf;
  sources.set(leaf, node);
  return leaf;
}

/** `key`, after throwing where it holds a `.` or is empty: prefs reads a dotted key as a path, and an empty one as
 *  the object itself, so its control would read and write a value the field never holds. */
function plainKey(key: string): string {
  if (key === '') {
    throw new Error(`[labkit] f.object field "" is empty; a field is one path segment`);
  }
  if (key.includes('.')) {
    throw new Error(
      `[labkit] f.object field "${key}" holds a "."; a path reads it as nested fields, so nest an f.object instead`,
    );
  }
  return key;
}

function createListNode(def: readonly string[]): ListNode;
function createListNode<T>(def: readonly T[], item: ConfigNode<T>): ListNode<T>;
function createListNode<T>(def: readonly T[], item?: ConfigNode<T>): ListNode<T> {
  return new ListNode<T>([...def], item ? { item: itemLeaf(item) } : {});
}

/** One value with named fields, built by `f.object`: a single leaf, where `f.group` would be a leaf per field. */
export class ObjectNode<T> extends BaseNode<T> {
  readonly kind = 'object';

  /** What this value reads as where it is one entry of a list's or a map's summary. Without it an entry reads as
   *  its first non-empty string field. */
  summary(summary: (value: T) => string): this {
    return this.ann({ summary });
  }
}

/** A record of one kind of value by arbitrary key, built by `f.map`. */
export class MapNode<T> extends BaseNode<Record<string, T>> {
  readonly kind = 'map';
}

/** One of several objects told apart by a tag field, built by `f.union`. */
export class UnionNode<T> extends BaseNode<T> {
  readonly kind = 'union';

  /** What this value reads as where it is one entry of a list's or a map's summary. Without it an entry reads as
   *  its variant's first non-empty string field, or else its tag. */
  summary(summary: (value: T) => string): this {
    return this.ann({ summary });
  }
}

/** The fields of an `f.object`, by key. */
export type Fields = Readonly<Record<string, ConfigNode>>;
/** The value of an `f.object`: each field's own value, under its key. */
export type FieldValues<S extends Fields> = { -readonly [K in keyof S]: NodeValue<S[K]> };
/** The variants of an `f.union`, by the tag value that picks each. */
export type Variants = Readonly<Record<string, ConfigNode<object> & { readonly kind: 'object' }>>;
/** The value of an `f.union`: one variant's value, carrying its key under the tag field, which a dotted tag
 *  names as a field of a field (`'paint.type'` is `{ paint: { type } }`), as prefs reads it. */
export type VariantValues<Tag extends string, V extends Variants> = {
  [K in keyof V & string]: PrefTagValue<Tag, K> & NodeValue<V[K]>;
}[keyof V & string];

/** Throws where the variant `key`'s fields would collide with the union's `tag`, a path: a field the tag names
 *  (the union writes it itself), or a field on its way that is not an object, which writing the tag would replace. */
function refuseTagClash(key: string, variant: ConfigNode, tag: string): void {
  const steps = tag.split('.');
  let children = (variant.annotations as { children?: Record<string, PrefLeaf> }).children;
  for (const [i, step] of steps.entries()) {
    if (!children || !Object.hasOwn(children, step)) return;
    const field = children[step] as PrefLeaf;
    const at = steps.slice(0, i + 1).join('.');
    if (i === steps.length - 1) {
      throw new Error(
        `[labkit] f.union variant "${key}" declares a field "${at}", the union's tag, which the union writes itself; rename the field or the tag`,
      );
    }
    if (field.kind !== 'object') {
      throw new Error(
        `[labkit] f.union variant "${key}" declares a field "${at}" that is not an f.object, where the union's tag "${tag}" writes a field inside it; rename the field or the tag`,
      );
    }
    children = (field as PrefObject).children as Record<string, PrefLeaf> | undefined;
  }
}

/** The builders for leaves whose value is made of other leaves' values, and for the leaf that has none. */
export const compound = {
  /** A list: of strings, or of whatever `item` builds — `f.list([0, 1], f.number(0).range(0, 9))`.
   *  Its row summarizes the list, and opens a dialog to edit it one entry per
   *  control. */
  list: createListNode,

  /** One value with these fields, read and written whole at this key — where
   *  `f.group` makes each field a leaf of its own. A field's label defaults to
   *  its key, title-cased. A key holding a `.` throws, since a path reads it as two. */
  object: <const S extends Fields>(fields: S): ObjectNode<FieldValues<S>> =>
    new ObjectNode(
      Object.fromEntries(
        Object.entries(fields).map(([key, node]) => [key, node.default]),
      ) as FieldValues<S>,
      {
        children: Object.fromEntries(
          Object.entries(fields).map(([key, node]) => [key, itemLeaf(node, plainKey(key))]),
        ),
      },
    ),

  /** A record of values by whatever key is typed, each one what `item` builds. */
  map: <T>(def: Readonly<Record<string, T>>, item: ConfigNode<T>): MapNode<T> =>
    new MapNode<T>({ ...def }, { item: itemLeaf(item) }),

  /** One of several objects, told apart by the string its `tag` field holds:
   *  `f.union('type', { linear: f.object({ angle: f.number(90) }), radial: f.object({ radius: f.number(1) }) })`.
   *  It starts as the first variant; a variant's label defaults to its key, title-cased. A dotted `tag` names a
   *  field of a field, `'paint.type'` the `type` of `paint`, as prefs reads it. A variant declaring the field the
   *  tag names throws, the tag being the union's to write, and so does one where a field on the tag's way is not an
   *  `f.object`. */
  union: <const Tag extends string, const V extends Variants>(
    tag: Tag,
    variants: V,
  ): UnionNode<VariantValues<Tag, V>> => {
    const [first] = Object.entries(variants);
    if (!first) throw new Error('[labkit] f.union needs at least one variant');
    for (const [key, node] of Object.entries(variants)) refuseTagClash(key, node, tag);
    const def = prefTaggedAs({ tag } as PrefUnion, { ...first[1].default }, first[0]);
    return new UnionNode(def as VariantValues<Tag, V>, {
      tag,
      variants: Object.fromEntries(
        Object.entries(variants).map(([key, node]) => [key, itemLeaf(node, key) as PrefObject]),
      ),
    });
  },

  /** A button among the rows, which calls `run` with the drawing panel's config and writer. Its label
   *  is the button's text. */
  action: (run: ConfigActionRun): ActionNode => new ActionNode(undefined, { run }),
  /** `of` is the path the shown leaf's value is written at, from the schema's root: `'view.grid'`. */
  alias: (of: string): AliasNode => new AliasNode(undefined, { of, name: '' }),
  /** A line of text among the rows. */
  label: (text: string): LabelNode => new LabelNode(undefined, { name: text }),
  /** A rule between the rows. */
  separator: (): SeparatorNode => new SeparatorNode(undefined, { name: '' }),
};
