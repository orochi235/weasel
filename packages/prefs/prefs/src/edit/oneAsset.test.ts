import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHistory } from '@weasel-js/history';
import type { PrefGroup } from '@weasel-js/prefs';
import { swapOp, type DocumentCodec, type DraftStorage } from './document';
import { asAssetSet, catalogIn, LONE_SCHEMA_ID, oneAssetCodec, sameSchema, schemaOf } from './oneAsset';
import { schemaCodec } from './schemaCodec';
import { nodeAt, setAttribute } from './schemaEdit';
import type { PrefTypes } from './types';
import { editAsset, NO_MOVES } from './assetSetEdit';

const BASE: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', children: {
      grid: { kind: 'boolean', name: 'Show grid', description: '', default: true },
      zoom: { kind: 'number', name: 'Zoom', description: '', default: 1, max: Infinity, unit: { toDisplay: (stored) => stored, fromDisplay: (display) => display } },
    } },
  },
};
const TYPES: PrefTypes = [];
const EDITS: ReadonlyArray<(schema: PrefGroup) => PrefGroup> = [
  (schema) => setAttribute(schema, 'view/grid', 'name', 'Grid'),
  (schema) => setAttribute(schema, 'view/zoom', 'default', 2),
  (schema) => setAttribute(schema, null, 'name', 'Settings'),
  (schema) => setAttribute(schema, 'view/zoom', 'name', 'Scale'),
];

function memory(): DraftStorage & { held: Map<string, string> } {
  const held = new Map<string, string>();
  return { held, getItem: (k) => held.get(k) ?? null, setItem: (k, v) => void held.set(k, v), removeItem: (k) => void held.delete(k) };
}

/** {@link EDITS} made and the last undone, under a real history, then saved and sent through `codec`. */
function driven<V>(codec: DocumentCodec<V>, base: V, edit: (value: V, to: (schema: PrefGroup) => PrefGroup) => V) {
  const storage = memory();
  let value = base;
  const emit = (next: V) => { value = next; };
  const history = createHistory(null, { selection: { get: () => ['view/grid'], set: () => {} } });
  for (const to of EDITS) history.applyOps([swapOp(value, edit(value, to), emit, 'attr')], 'edit schema');
  history.undo();
  codec.saveDraft('k', value, base, history.serialize(), 5, storage);
  codec.saveSent('k', codec.packSent(value, base), storage);
  return storage;
}

describe('a schema as an asset set of one', () => {
  beforeEach(() => { vi.useFakeTimers({ now: 1_000 }); });
  afterEach(() => { vi.useRealTimers(); });

  it('holds the schema it was made of', () => {
    expect(schemaOf(asAssetSet(BASE))).toBe(BASE);
    expect(sameSchema(asAssetSet(BASE), asAssetSet(BASE))).toBe(true);
    expect(sameSchema(asAssetSet(BASE), asAssetSet({ ...BASE }))).toBe(false);
  });

  it('stores the draft and what was sent byte for byte as the schema’s own codec does', () => {
    const alone = driven(schemaCodec<PrefGroup>(TYPES), BASE, (schema, to) => to(schema));
    const asOne = driven(oneAssetCodec<PrefGroup>(TYPES), asAssetSet(BASE), (ws, to) => editAsset(ws, LONE_SCHEMA_ID, to(schemaOf(ws)), NO_MOVES));
    expect([...asOne.held.keys()]).toEqual(['k', 'k:sent']);
    expect(asOne.held.get('k')).toBe(alone.held.get('k'));
    expect(asOne.held.get('k:sent')).toBe(alone.held.get('k:sent'));
    expect(JSON.parse(alone.held.get('k')!).steps.stacks.undoStack).toHaveLength(EDITS.length - 1);
  });

  it('opens a draft the schema’s own codec stored, a step back to the baseline landing on its schema', () => {
    const alone = driven(schemaCodec<PrefGroup>(TYPES), BASE, (schema, to) => to(schema));
    const base = asAssetSet(BASE);
    const opened = oneAssetCodec<PrefGroup>(TYPES).openDraft('k', base, alone)!;
    expect(schemaOf<PrefGroup>(opened.value).name).toBe('Settings');
    const first = opened.stacks!.undoStack[0]!.forwardOps[0]!.args as { before: typeof base };
    expect(sameSchema(first.before, base)).toBe(true);
  });

  it('opens a draft saved beside a catalog the baseline no longer has, as its schema', () => {
    const catalog: PrefGroup = { name: 'Actions', children: {} };
    const codec = oneAssetCodec<PrefGroup>(TYPES);
    const storage = memory();
    const withCatalog = asAssetSet(BASE, catalog);
    const edited = asAssetSet(setAttribute(BASE, 'view/grid', 'name', 'Grid'), catalog);
    codec.saveDraft('k', edited, withCatalog, createHistory(null).serialize(), 5, storage);
    const opened = codec.openDraft('k', asAssetSet(BASE), storage)!;
    expect(nodeAt(schemaOf<PrefGroup>(opened.value), 'view/grid')).toMatchObject({ name: 'Grid' });
  });

  it('takes a submission in the form it was sent in, whatever catalog the baseline has now', () => {
    const codec = oneAssetCodec<PrefGroup>(TYPES);
    const catalog: PrefGroup = { name: 'Actions', children: {} };
    const sentSchema = setAttribute(BASE, 'view/grid', 'name', 'Grid');
    const sent = JSON.parse(JSON.stringify(codec.packSent(asAssetSet(sentSchema), asAssetSet(BASE))));
    const accepted = setAttribute(sentSchema, 'view/zoom', 'name', 'Scale');
    const base = asAssetSet(accepted, catalog);
    expect(codec.afterTaken(asAssetSet(sentSchema, catalog), sent, base)).toBe(base);
    const envelope = { [LONE_SCHEMA_ID]: sent };
    expect(codec.afterTaken(asAssetSet(sentSchema, catalog), envelope, base)).toBe(base);
  });

  it('leaves the catalog as it stands when a submission is taken, the submission holding the schema alone', () => {
    const codec = oneAssetCodec<PrefGroup>(TYPES);
    const catalog: PrefGroup = { name: 'Actions', children: { a: { name: 'A', children: {} }, b: { name: 'B', children: {} } } };
    const sorted: PrefGroup = { name: 'Actions', children: { b: catalog.children.b!, a: catalog.children.a! } };
    const edited = setAttribute(BASE, 'view/grid', 'name', 'Grid');
    const sent = JSON.parse(JSON.stringify(codec.packSent(asAssetSet(edited, sorted), asAssetSet(BASE, catalog))));
    const next = codec.afterTaken(asAssetSet(edited, sorted), sent, asAssetSet(edited, catalog));
    expect(catalogIn(next)).toBe(sorted);
    expect(schemaOf(next)).toBe(edited);
  });

  it('reads a submission kept beside a catalog before a unit named its places `places` as one sent now', () => {
    const codec = oneAssetCodec<PrefGroup>(TYPES);
    const unit = (places: number) => ({ suffix: 'pt', scale: 1, places });
    const before = setAttribute(BASE, 'view/grid', 'unit', unit(3));
    const sentSchema = setAttribute(before, 'view/grid', 'name', 'Grid');
    const packed = JSON.stringify(codec.packSent(asAssetSet(sentSchema), asAssetSet(before))).replaceAll('"places"', '"precision"');
    const envelope = { [LONE_SCHEMA_ID]: JSON.parse(packed) };
    // The host took the submission, then changed the unit the reader never touched.
    const base = asAssetSet(setAttribute(sentSchema, 'view/grid', 'unit', unit(4)));
    expect(codec.afterTaken(asAssetSet(sentSchema), envelope, base, asAssetSet(before))).toBe(base);
  });
});
