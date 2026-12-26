import { isPlainObject } from '@weasel-js/core';
import {
  isPrefLinearUnit,
  type PrefLeaf,
  type PrefList,
  type PrefMap,
  type PrefNumber,
  type PrefObject,
  type PrefUnion,
  prefCanAuto,
  prefChildrenOf,
  prefObjectField,
  prefSectionLeaves,
  prefVariantOf,
  resolvePrefUnit,
} from '@weasel-js/prefs';
import { MINUS_SIGN, qty, withUnit } from '@weasel-js/quantity';
import { getOwn } from '@weasel-js/registry';
import { prefFieldProps } from '@weasel-js/ui/components/Prefs';
import { defaultDisplay, PropertyAutoReadout, RowScope } from '@weasel-js/ui/components/Properties';
import type { ReactNode } from 'react';
import { autoQuotes } from '../config/autoConfig';
import type { InDialogOptions, LeafRenderer } from '../config/types';
import { DraftDialogRow } from './DraftDialogRow';
import { draftLeafContext } from './draftContext';
import { extra } from './fields';

export type { InDialogOptions };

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
  const own = extra<(v: unknown) => string>(leaf, 'summary');
  if (own) return own(value);
  const object = objectOf(leaf, value);
  for (const [key] of object ? prefSectionLeaves(prefChildrenOf(object)) : []) {
    const field = getOwn(value, key);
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
  const fields = new Map(prefSectionLeaves(prefChildrenOf(object)));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => {
      const field = fields.get(k);
      return [k, field ? shownValue(field, v) : v];
    }),
  );
}

/** The one-line summary a dialog row shows of `leaf`'s value when it is given none. */
export function summarizeLeaf(leaf: PrefLeaf, value: unknown): string {
  return summarizeValue(shownValue(leaf, value));
}

/** An auto value as tooltip text. A number with a unit or a display reads as its field shows it. Any other computed
 *  number is cut to 6 significant digits, so `0.1 + 0.2` reads `0.3`. */
export function summarizeAuto(value: unknown, leaf: PrefLeaf): string {
  if (typeof value !== 'number') return summarizeLeaf(leaf, value);
  const text = leaf.kind === 'number' ? numberText(leaf as PrefNumber, value) : undefined;
  return text ?? summarizeValue(Number(value.toPrecision(6)));
}

/** What an auto row reads out beside its control: the word, with `value` quoted after it where one is given. */
export const autoReadout = (value: string | undefined): ReactNode =>
  value === undefined ? 'auto' : <PropertyAutoReadout value={value} />;

/**
 * Moves a control into a modal: the row becomes a button showing a summary of
 * the value, and the button opens a dialog whose body is `body`, handed the
 * same context a row renderer gets. For a leaf whose editor will never fit a
 * sidebar row. The body edits a draft, which Done writes — through
 * `opts.commit` when given — and Cancel or Escape drops. The body writes each
 * edit into the draft as it is made: a write after the dialog closes, such as
 * one from an unmount cleanup, is dropped.
 */
export function inDialog(body: LeafRenderer, opts: InDialogOptions = {}): LeafRenderer {
  return (ctx) => {
    const { pref, value, auto, setAuto } = ctx;
    const summary = opts.summary ?? ((v: unknown) => summarizeLeaf(pref, v));
    const pinned = !prefCanAuto(pref);
    return (
      <RowScope
        auto={auto}
        onAutoChange={pinned ? undefined : setAuto}
        changed={ctx.changed}
        error={ctx.error}
      >
        <DraftDialogRow
          label={pref.name}
          description={pref.description}
          summary={summary(value)}
          title={opts.title}
          disabled={ctx.disabled}
          readout={
            auto
              ? autoReadout(autoQuotes(pref) ? summarizeAuto(value, pref) : undefined)
              : undefined
          }
          value={value}
          setValue={ctx.setValue}
          commit={opts.commit}
          auto={auto}
          setAuto={pinned ? undefined : setAuto}
        >
          {(draft, setDraft, update, drafted) =>
            // Every way the body writes goes to the draft, from the draft, its source included: a write past it
            // would land at once and survive Cancel. Its auto choice and its reset are drafted too; Done alone
            // writes them.
            body(
              draftLeafContext(ctx, {
                value: draft,
                setValue: setDraft,
                update,
                auto: drafted.auto,
                setAuto: pinned ? undefined : drafted.setAuto,
              }),
            )
          }
        </DraftDialogRow>
      </RowScope>
    );
  };
}
