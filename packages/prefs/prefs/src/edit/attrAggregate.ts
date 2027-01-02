import { isPrefLeaf, prefChildrenOf, prefObjectField, prefObjectOf, prefSectionLeaves, type PrefLeaf, type PrefObject } from '../index';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { autoRowsOf, withAutoRow, type AutoRow } from './autoRows';
import { attributeSchema, type AttributeSchema, type CustomKinds, type KindAttrs } from './kindSchemas';
import type { RegisteredAction } from './registeredActionAttrs';
import { nodeAt, setAttribute, type SchemaNode, type SchemaRoot } from './schemaEdit';

/** Attribute kinds whose control shows one whole value. Several that disagree are listed and not edited, but for an object, which is split by field. */
export const WHOLE: ReadonlySet<string> = new Set(['list', 'map', 'object', 'union']);

const fieldsOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

/**
 * An object attribute whose values disagree, field by field: the fields every value agrees on, and the path under
 * `at` of each that they do not. Null when a field that disagrees has a control with no mixed state.
 */
function splitObject(
  def: PrefObject, each: readonly unknown[], at: string, drawsMixed: (kind: string) => boolean,
): { agreed: Record<string, unknown>; mixed: string[] } | null {
  let agreed: Record<string, unknown> = {};
  const mixed: string[] = [];
  // A field's key is dotted where it sits in a section (`nib.angle`), and is read and written as a path.
  const agree = (key: string, value: unknown) => { agreed = withObjectField(agreed, key.split('.'), value) ?? {}; };
  for (const [key, field] of prefSectionLeaves(prefChildrenOf(def))) {
    const held = each.map((value) => prefObjectField(prefObjectOf(def, value), key));
    if (held.every((value) => deepEqual(value, held[0]))) {
      if (held[0] !== undefined) agree(key, held[0]);
    } else if (field.kind === 'object') {
      const inner = splitObject(field as PrefObject, held, `${at}.${key}`, drawsMixed);
      if (inner === null) return null;
      agree(key, inner.agreed);
      mixed.push(...inner.mixed);
    } else if (drawsMixed(field.kind)) {
      mixed.push(`${at}.${key}`);
    } else {
      return null;
    }
  }
  return { agreed, mixed };
}

/** The fields an `object` leaf defines, each by its key's path: a field in a section is keyed `nib.angle`. */
type FieldDefs = ReadonlyArray<readonly [readonly string[], PrefLeaf]>;
const fieldDefsOf = (def: PrefObject): FieldDefs => prefSectionLeaves(prefChildrenOf(def)).map(([key, leaf]) => [key.split('.'), leaf]);

/**
 * `held` with `value` at the field `keys` name, a field holding nothing left out: `undefined` once no field is left.
 * Given the `object` leaf `def` that `held` is a value of, a scalar there starts from what its `fromScalar` lifts it
 * to, and so does one at each `object` field on the way down, by that field's own definition.
 */
function withObjectField(held: unknown, keys: readonly string[], value: unknown, def?: PrefObject, fields: FieldDefs = def ? fieldDefsOf(def) : []): Record<string, unknown> | undefined {
  const [key, ...rest] = keys;
  const next = { ...fieldsOf(def ? prefObjectOf(def, held) ?? held : held) };
  let inner = value;
  if (rest.length > 0) {
    const under = fields.filter(([parts]) => parts[0] === key).map(([parts, leaf]) => [parts.slice(1), leaf] as const);
    const whole = under.find(([parts, leaf]) => parts.length === 0 && leaf.kind === 'object');
    inner = whole
      ? withObjectField(getOwn(next, key!), rest, value, whole[1] as PrefObject)
      : withObjectField(getOwn(next, key!), rest, value, undefined, under.filter(([parts]) => parts.length > 0));
  }
  if (inner === undefined) delete next[key!];
  else setOwn(next, key!, inner);
  return Object.keys(next).length > 0 ? next : undefined;
}

/** Whether `attr` names a field inside an object attribute of `schema`, as `frame.edge` does, and not an attribute. */
export function isObjectField(schema: AttributeSchema, attr: string): boolean {
  const top = attr.split('.')[0]!;
  return top !== attr && objectAttr(schema, top) !== undefined;
}

/** The `object` attribute `schema` defines as `name`, `undefined` where it defines another kind or none. */
function objectAttr(schema: AttributeSchema, name: string): PrefObject | undefined {
  const def = getOwn(schema.shared, name) ?? getOwn(schema.own, name) ?? getOwn(schema.auto, name);
  return def?.kind === 'object' ? def as PrefLeaf as PrefObject : undefined;
}

/**
 * The field `attr` names set on the node at each of `paths`, inside that node's own object, as one edit. Given the
 * `schema` the attribute is in, a node holding a scalar there starts from what the attribute's `fromScalar` lifts it to,
 * and one holding a scalar in an `object` field on the way from what that field's own `fromScalar` does.
 */
export function setObjectField<R extends SchemaRoot>(root: R, paths: ReadonlyArray<string | null>, attr: string, value: unknown, schema?: AttributeSchema): R {
  const [top, ...field] = attr.split('.');
  const def = schema && objectAttr(schema, top!);
  return paths.reduce<R>((next, path) => {
    const holds = getOwn(nodeAt(next, path) as unknown as Record<string, unknown>, top!);
    return setAttribute(next, path, top!, withObjectField(holds, field, value, def));
  }, root);
}

/** One of the Auto panel's rows set on the node at each of `paths`, in that node's own `auto`, as one edit. */
export function setAutoRow<R extends SchemaRoot>(root: R, paths: ReadonlyArray<string | null>, row: AutoRow, value: unknown): R {
  return paths.reduce<R>((next, path) => setAttribute(next, path, 'auto', withAutoRow((nodeAt(next, path) as PrefLeaf).auto, row, value)), root);
}

/** Several nodes' attributes as one form. */
export interface AttributeAggregate {
  /** The attributes every node has, each with one definition. */
  schema: AttributeSchema;
  /** Each agreed attribute's value. A mixed one has no entry. */
  values: Record<string, unknown>;
  /** The attributes in `schema` whose values disagree, and under an object attribute the path of each field that does. */
  mixed: ReadonlySet<string>;
  /** {@link values} and {@link mixed} for the Auto panel's rows, which all come from a leaf's one `auto` field. */
  auto: { values: Record<string, unknown>; mixed: ReadonlySet<string> };
  /** Attributes every node has that cannot be edited together: their values disagree, or so do their definitions. */
  apart: readonly string[];
  /** The leaf kind every node has; `null` when all are leaves of differing kinds; `undefined` when any is not a leaf. */
  kind: string | null | undefined;
}

/**
 * The attributes `nodes` share, as {@link attributeSchema} gives them for one. `drawsMixed` says whether an
 * attribute kind's control has a mixed state; one that does not is left out when its values disagree, but for an
 * object, which is kept field by field where every field that disagrees has one.
 */
export function aggregateAttributes(
  nodes: readonly SchemaNode[], custom: CustomKinds = {}, drawsMixed: (kind: string) => boolean = (k) => !WHOLE.has(k),
  actions?: readonly RegisteredAction[],
): AttributeAggregate {
  if (nodes.length === 0) {
    return { schema: { shared: {}, own: {}, auto: {}, entry: {}, readOnly: [] }, values: {}, mixed: new Set(), auto: { values: {}, mixed: new Set() }, apart: [], kind: undefined };
  }
  const [first, ...rest] = nodes.map((n) => attributeSchema(n, custom, actions));
  const fields = nodes.map((n) => n as unknown as Record<string, unknown>);
  const rows = nodes.map((n) => (isPrefLeaf(n) ? autoRowsOf(n) : {}) as Record<string, unknown>);
  const shown = { values: {} as Record<string, unknown>, mixed: new Set<string>() };
  const auto = { values: {} as Record<string, unknown>, mixed: new Set<string>() };
  const apart: string[] = [];
  const common = (part: 'shared' | 'own' | 'auto'): KindAttrs => {
    const out: KindAttrs = {};
    const held = part === 'auto' ? rows : fields;
    const { values, mixed } = part === 'auto' ? auto : shown;
    for (const [key, def] of Object.entries(first![part])) {
      if (!rest.every((s) => deepEqual(getOwn(s[part], key), def))) {
        if (rest.every((s) => Object.hasOwn(s[part], key))) apart.push(key);
        continue;
      }
      const first = getOwn(held[0]!, key);
      if (held.every((h) => deepEqual(getOwn(h, key), first))) {
        setOwn(out, key, def);
        if (first !== undefined) setOwn(values, key, first);
      } else if (drawsMixed(def.kind)) {
        setOwn(out, key, def);
        mixed.add(key);
      } else {
        const split = def.kind === 'object' ? splitObject(def as PrefLeaf as PrefObject, held.map((h) => getOwn(h, key)), key, drawsMixed) : null;
        if (split === null) {
          apart.push(key);
          continue;
        }
        setOwn(out, key, def);
        setOwn(values, key, split.agreed);
        for (const at of split.mixed) mixed.add(at);
      }
    }
    return out;
  };
  const schema: AttributeSchema = {
    shared: common('shared'),
    own: common('own'),
    auto: common('auto'),
    // What a list or a map holds is edited one node at a time.
    entry: rest.length === 0 ? first!.entry : {},
    readOnly: first!.readOnly.filter(([k, v]) => rest.every((s) => s.readOnly.some(([k2, v2]) => k2 === k && deepEqual(v2, v)))),
  };
  const kinds = nodes.map((n) => (isPrefLeaf(n) ? n.kind : undefined));
  const kind = kinds.includes(undefined) ? undefined : kinds.every((k) => k === kinds[0]) ? kinds[0]! : null;
  return { schema, ...shown, auto, apart, kind };
}

/** What a node of the action catalog offers to edit: what a pref dragged out of it takes along. */
const CATALOG_ATTRS: ReadonlySet<string> = new Set(['name', 'description', 'icon', 'label', 'control']);

/** `all` as the action catalog shows it: the attributes a catalog's node offers, and the action its prefs fire listed with what is not edited. */
export function catalogAttributes(all: AttributeAggregate): AttributeAggregate {
  const offered = (part: KindAttrs): KindAttrs => Object.fromEntries(Object.entries(part).filter(([name]) => CATALOG_ATTRS.has(name)));
  const fires = all.values.action;
  const readOnly: Array<[string, unknown]> = [...(fires === undefined ? [] : [['action', fires] as [string, unknown]]), ...all.schema.readOnly];
  return { ...all, schema: { shared: offered(all.schema.shared), own: offered(all.schema.own), auto: {}, entry: {}, readOnly } };
}
