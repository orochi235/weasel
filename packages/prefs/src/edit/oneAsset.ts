import { getOwn, isPlainObject } from '@weasel-js/registry';
import type { PrefGroup } from '../index';
import type { DocumentCodec } from './document';
import { schemaCodec } from './schemaCodec';
import type { SchemaRoot } from './schemaEdit';
import { mapSwaps } from './swaps';
import type { PrefTypes } from './types';
import { catalogOf, type AssetSet } from './assetSet';
import { assetSetCodec } from './assetSetCodec';

/** The id of the one asset a lone schema is edited as. */
export const LONE_SCHEMA_ID = 'schema';
/** The id of the catalog a lone schema's Actions pane sorts the host's actions in. */
export const CATALOG = 'actions';

/** An asset set of `schema`, and of `catalog` where the editor keeps one. */
export function asAssetSet(schema: SchemaRoot, catalog?: PrefGroup): AssetSet {
  return {
    assets: [
      { id: LONE_SCHEMA_ID, kind: 'schema', label: schema.name, root: schema },
      ...(catalog ? [{ id: CATALOG, kind: 'actions' as const, label: catalog.name, root: catalog }] : []),
    ],
  };
}

/** The schema an asset set made by {@link asAssetSet} holds. */
export function schemaOf<S extends SchemaRoot>(assetSet: AssetSet): S {
  return assetSet.assets[0]!.root as S;
}

/** The catalog an asset set of one keeps beside its schema, where it keeps one. */
export const catalogIn = (assetSet: AssetSet): PrefGroup | undefined => catalogOf(assetSet)?.root as PrefGroup | undefined;

/** Whether two asset sets of one hold the same schema and the same catalog, which is all either holds. */
export const sameSchema = (a: AssetSet, b: AssetSet): boolean => schemaOf(a) === schemaOf(b) && catalogIn(a) === catalogIn(b);

/** The schema a submission holds: a lone schema's as it is, and the schema's entry of an asset set's, which one sent
 *  beside a catalog was kept as. */
const schemaSent = (sent: unknown): unknown =>
  (isPlainObject(sent) && Object.hasOwn(sent, LONE_SCHEMA_ID) && Object.keys(sent).every((k) => k === LONE_SCHEMA_ID || k === CATALOG) ? getOwn(sent, LONE_SCHEMA_ID) : sent);

/**
 * How a document keeps an asset set of one. With no catalog it stores what {@link schemaCodec} stores for the schema
 * alone; with one, what {@link assetSetCodec} stores for both. A draft opens in whichever it was saved as: one saved
 * before the catalog was kept on the baseline's catalog, and one saved with a catalog the baseline no longer has as
 * its schema. A submission holds the schema alone, the catalog being the host's to keep, so taking one leaves the
 * catalog as it stands.
 */
export function oneAssetCodec<S extends SchemaRoot>(types: PrefTypes): DocumentCodec<AssetSet> {
  const lone = schemaCodec<S>(types);
  const both = assetSetCodec(types);
  const of = (assetSet: AssetSet) => schemaOf<S>(assetSet);
  return {
    openDraft(key, base, storage) {
      const kept = both.openDraft(key, base, storage);
      if (kept) return kept;
      const opened = lone.openDraft(key, of(base), storage);
      const around = (schema: S) => asAssetSet(schema, catalogIn(base));
      return opened && { ...opened, value: around(opened.value), stacks: opened.stacks && mapSwaps(opened.stacks, around) };
    },
    saveDraft(key, value, base, stacks, savedAt, storage) {
      if (catalogIn(base)) both.saveDraft(key, value, base, stacks, savedAt, storage);
      else lone.saveDraft(key, of(value), of(base), mapSwaps(stacks, of), savedAt, storage);
    },
    dropDraft: lone.dropDraft,
    packSent: (value, base) => lone.packSent(of(value), of(base)),
    afterTaken(value, sent, base, editedOn) {
      const next = asAssetSet(lone.afterTaken(of(value), schemaSent(sent), of(base), editedOn && of(editedOn)), catalogIn(value));
      return sameSchema(next, base) ? base : next;
    },
    saveSent: lone.saveSent,
    openSent: lone.openSent,
    dropSent: lone.dropSent,
  };
}
