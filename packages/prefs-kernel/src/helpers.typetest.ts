import { filterPrefSubtree, visiblePrefSubtree } from './helpers';
import { pref } from './build';
import type { PrefGroup } from './groups';
import type { PrefBoolean, PrefLeaf } from './schema';

const schema = pref.group('View', { grid: pref.boolean('Grid', true), debug: pref.boolean('Debug', false, { hidden: true }) });
const visible = visiblePrefSubtree(schema, false)!;
// @ts-expect-error a hidden key is gone, so no key of the schema's own type is promised
void visible.children.debug.default;
const filtered = filterPrefSubtree(schema, 'grid')!;
// @ts-expect-error a key that does not match is gone
void filtered.children.debug.default;
const group: PrefGroup = visible;

const shape = { kind: 'object', name: 'Shape', description: '', default: {}, children: { debug: schema.children.debug } } as const satisfies PrefLeaf;
// @ts-expect-error a hidden field is gone from an object leaf
const shown: typeof shape | null = visiblePrefSubtree(shape, false);
declare const leaf: PrefBoolean;
const kept: PrefBoolean | null = filterPrefSubtree(leaf, 'x');
void group; void kept; void shown;
