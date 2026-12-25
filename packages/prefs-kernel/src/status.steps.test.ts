import { describe, expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefValueAt } from './helpers';
import type { PrefLeaf } from './schema';
import { applyPrefConditions, prefJudge, prefReader, prefStatusAt } from './status';

const bool = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...extra }) as PrefLeaf;
const num = (name: string, extra: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const over = (values: unknown) => prefJudge({ name: '', children: {} }, (path) => prefValueAt(values, path));

describe('a step that names no entry', () => {
  it("answers for a list where the step is not an index, its `length` included", () => {
    const item = { kind: 'object', name: 'Row', description: '', default: {}, enableIf: { path: 'editing' }, children: { on: bool('On') } } as PrefLeaf;
    const schema: PrefGroup = { name: '', children: { editing: bool('Editing'), rows: { kind: 'list', name: 'Rows', description: '', default: [], item } as PrefLeaf } };
    const holds = over({ editing: false });
    expect(prefStatusAt(schema, 'rows.length', holds).enabled).toBe(true);
    expect(prefStatusAt(schema, 'rows.first.on', holds).enabled).toBe(true);
    expect(prefStatusAt(schema, 'rows.0', holds).enabled).toBe(false);
    expect(prefStatusAt(schema, 'rows.*.on', holds).enabled).toBe(false);
  });

  it('reads a map wildcard as a whole step, not as part of a key', () => {
    const item = { kind: 'object', name: 'Row', description: '', default: {}, children: { on: bool('On'), size: num('Size') } } as PrefLeaf;
    const schema: PrefGroup = {
      name: '',
      children: {
        g: { name: 'G', enableIf: { path: 'g.rows.first.on', is: true }, children: { rows: { kind: 'map', name: 'Rows', description: '', default: {}, item } as PrefLeaf } },
      },
    };
    const holds = over({ g: { rows: { first: { on: false } } } });
    // `rows.*.other` runs past the item, so it answers for `rows.*`, the way to the switch.
    expect(prefStatusAt(schema, 'g.rows.*.other', holds)).toEqual(prefStatusAt(schema, 'g.rows.*', holds));
    expect(prefStatusAt(schema, 'g.rows.*.size', holds).enabled).toBe(false);
  });
});

describe('a switch in a map entry whose key holds a dot', () => {
  const item = { kind: 'object', name: 'Preset', description: '', default: {}, children: { on: bool('On'), size: num('Size') } } as PrefLeaf;
  const schemaReading = (read: string): PrefGroup => ({
    name: '',
    children: {
      g: { name: 'G', enableIf: { path: read, is: true }, children: { presets: { kind: 'map', name: 'Presets', description: '', default: {}, item } as PrefLeaf, other: num('Other') } },
    },
  });
  const values = { g: { presets: { 'office.east': { on: false, size: 1 } } } };

  for (const read of [String.raw`g.presets.office\.east.on`, 'g.presets.office.east.on']) {
    it(`spares the switch read as ${read}, in the walk and in a point query of either spelling`, () => {
      const schema = schemaReading(read);
      const holds = prefJudge(schema, prefReader(schema, values));
      expect([...applyPrefConditions(schema, holds).disabled].sort()).toEqual(['g', 'g.other', 'g.presets.*.size']);
      for (const at of [String.raw`g.presets.office\.east`, 'g.presets.office.east']) {
        expect(prefStatusAt(schema, `${at}.on`, holds).enabled).toBe(true);
        expect(prefStatusAt(schema, at, holds).enabled).toBe(true);
        expect(prefStatusAt(schema, `${at}.size`, holds).enabled).toBe(false);
      }
      expect(prefStatusAt(schema, 'g.presets.west.on', holds).enabled).toBe(false);
    });
  }
});
