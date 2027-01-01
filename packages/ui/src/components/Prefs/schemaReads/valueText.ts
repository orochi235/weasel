// A pref's value as one line of text, as its field writes it.

import {
  isPrefLinearUnit,
  prefChildrenOf,
  prefDecodedValue,
  prefLeafLacks,
  prefObjectField,
  prefObjectWithField,
  prefSectionLeaves,
  prefVariantOf,
  resolvePrefUnit,
  type PrefEnum,
  type PrefLeaf,
  type PrefList,
  type PrefMap,
  type PrefNumber,
  type PrefObject,
  type PrefUnion,
} from '@weasel-js/prefs';
import { MINUS_SIGN, qty, withUnit } from '@weasel-js/quantity';
import { isPlainObject } from '@weasel-js/registry';
import { defaultDisplay } from '../../Properties/number/NumberControls';
import { prefFieldProps } from '../leafDrawing/prefField';

/** `value` as JSON, a bigint anywhere in it written as its digits, which `JSON.stringify` refuses. */
const jsonText = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) => (typeof v === 'bigint' ? v.toString() : v));

/** `value` as text, a number's minus signs written U+2212. */
const plainText = (value: unknown): string =>
  typeof value === 'number' || typeof value === 'bigint'
    ? String(value).replaceAll('-', MINUS_SIGN)
    : String(value ?? '');

const written = (entry: unknown): string =>
  entry !== null && typeof entry === 'object' ? jsonText(entry) : plainText(entry);

/** A value as one line, knowing nothing of the leaf it belongs to. */
export function summarizeValue(value: unknown): string {
  if (Array.isArray(value)) return value.length === 0 ? 'None' : value.map(written).join(', ');
  if (value === undefined || value === null || value === '') return 'None';
  return typeof value === 'object' ? jsonText(value) : plainText(value);
}

/** `value` as `leaf`'s field writes it — through its `display` or its unit, and infinity as the word its
 *  `endless` end gives it — or `undefined` where the leaf says nothing of how it shows. */
export function numberText(leaf: PrefNumber, value: number): string | undefined {
  const { unit: given } = leaf;
  const bare = leaf.display === undefined && leaf.infinity === undefined && Number.isFinite(value);
  if (bare && given === undefined) return undefined;
  // A unit made of functions may say how it writes a value; a linear unit's own format only rounds.
  if (bare && given !== undefined && !isPrefLinearUnit(given) && given.format !== undefined)
    return resolvePrefUnit(given).format(value);
  const field = prefFieldProps(leaf, { value, setValue: () => {} });
  if (field?.kind !== 'number' || typeof field.value !== 'number') return undefined;
  const text = qty(field.value, field.display ?? defaultDisplay(field)).text;
  const unit = field.unit;
  return Number.isFinite(value) && typeof unit === 'string' ? withUnit(text, unit) : text;
}

/** A quantity as its field writes it: its number, and the unit it is held in. */
function quantityText(leaf: PrefLeaf, value: unknown): string | undefined {
  const field = prefFieldProps(leaf, { value, setValue: () => {} });
  if (field?.kind !== 'quantity' || typeof field.value !== 'number') return undefined;
  const text = qty(field.value, field.display ?? defaultDisplay({ step: field.step })).text;
  return field.unit === undefined ? text : withUnit(text, field.unit);
}

/** The fields that describe `value`: an object's own, or the variant's of a union. */
function objectOf(leaf: PrefLeaf, value: Record<string, unknown>): PrefObject | undefined {
  if (leaf.kind === 'union') return prefVariantOf(leaf as PrefUnion, value)?.[1];
  return leaf.kind === 'object' ? (leaf as PrefObject) : undefined;
}

/** An object or union value as one entry of a list or a map: the schema's own summary, else its first non-empty
 *  string field, else a union's tag. `undefined` where none of those says anything. */
function entryText(leaf: PrefLeaf, value: unknown): string | undefined {
  if (!isPlainObject(value)) return undefined;
  // An extra of labkit's, which `PrefLeaf` has no field for.
  const own = (leaf as { summary?: (v: unknown) => string }).summary;
  if (own) return own(value);
  const object = objectOf(leaf, value);
  for (const [key] of object ? prefSectionLeaves(prefChildrenOf(object)) : []) {
    const field = prefObjectField(value, key);
    if (typeof field === 'string' && field !== '') return field;
  }
  if (leaf.kind !== 'union') return undefined;
  const tag = prefObjectField(value, (leaf as PrefUnion).tag);
  return typeof tag === 'string' ? tag : undefined;
}

/** One entry of a list or a map, as its summary shows it. */
const shownEntry = (item: PrefLeaf, entry: unknown): unknown =>
  entryText(item, entry) ?? shownValue(item, entry);

/** `value` with each number that has a unit as its field writes it, at any depth of a compound leaf. */
function shownValue(leaf: PrefLeaf, value: unknown): unknown {
  if (leaf.kind === 'number')
    return typeof value === 'number' ? (numberText(leaf as PrefNumber, value) ?? value) : value;
  if (leaf.kind === 'quantity') return quantityText(leaf, value) ?? value;
  if (leaf.kind === 'list') {
    const { item } = leaf as PrefList;
    return Array.isArray(value) ? value.map((entry) => shownEntry(item, entry)) : value;
  }
  if (!isPlainObject(value)) return value;
  if (leaf.kind === 'map') {
    const { item } = leaf as PrefMap;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shownEntry(item, v)]));
  }
  const object = objectOf(leaf, value);
  if (!object) return value;
  let shown = value;
  for (const [key, field] of prefSectionLeaves(prefChildrenOf(object))) {
    const held = prefObjectField(value, key);
    if (held === undefined) continue;
    const display = shownValue(field, held);
    if (display !== held) shown = prefObjectWithField(object, shown, key, display);
  }
  return shown;
}

/** The one-line summary a dialog row shows of `leaf`'s value when it is given none. */
export function summarizeLeaf(leaf: PrefLeaf, value: unknown): string {
  return summarizeValue(shownValue(leaf, value));
}

/** An auto value as tooltip text. A number with a unit or a display reads as its field shows it. Any other computed
 *  number, a quantity's bare one included, is cut to 6 significant digits, so `0.1 + 0.2` reads `0.3`. */
export function summarizeAuto(value: unknown, leaf: PrefLeaf): string {
  if (typeof value !== 'number') return summarizeLeaf(leaf, value);
  const text = leaf.kind === 'number' ? numberText(leaf as PrefNumber, value) : undefined;
  return text ?? summarizeValue(Number(value.toPrecision(6)));
}

/** `value` as {@link summarizeAuto} writes it, a quantity as its field does, or `undefined` where that is no text a reader knows it by: a value of a
 *  kind of the app's own, or one made of several fields. */
export function valueText(leaf: PrefLeaf, value: unknown): string | undefined {
  // One held in a unit is an object, and still one text.
  const quantity = leaf.kind === 'quantity' ? quantityText(leaf, value) : undefined;
  if (quantity !== undefined) return quantity;
  if (prefLeafLacks(leaf) !== undefined) return undefined;
  if (leaf.kind === 'number' && (leaf as PrefNumber).encoding !== undefined) {
    const number = leaf as PrefNumber;
    const decoded = prefDecodedValue(number, value);
    return typeof decoded === 'number' ? summarizeAuto(decoded, { ...number, encoding: undefined }) : undefined;
  }
  const decoded = prefDecodedValue(leaf, value);
  if (isPlainObject(decoded)) return undefined;
  if (typeof decoded === 'boolean') return decoded ? 'on' : 'off';
  if (leaf.kind === 'enum') {
    return (leaf as PrefEnum).options.find((option) => option.value === decoded)?.label ?? summarizeAuto(decoded, leaf);
  }
  if (leaf.kind !== 'list' && prefFieldProps(leaf, { value, setValue: () => {} }) === null) return undefined;
  return summarizeAuto(value, leaf);
}
