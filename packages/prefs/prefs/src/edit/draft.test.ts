import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import type { SerializedHistory } from '@weasel-js/history';
import { writeLocal } from '@weasel-js/storage';
import { openDraft, packDraft, packSteps, type StoredSteps, SWAP, unpackDraft, unpackSteps } from './draft';
import { moveNodes, nodeAt, renameKey, setAttribute } from './schemaEdit';

const enc = { read: () => true, write: (on: boolean) => on };
const SOURCE: PrefGroup = {
  name: 'Root',
  children: {
    view: { name: 'View', children: {
      snap: { kind: 'boolean', name: 'Snap', description: '', default: false, encoding: enc },
      cut: { kind: 'number', name: 'Cut', description: '', default: 1, max: Infinity },
    } },
    other: { name: 'Other', children: {} },
  },
};

const round = (schema: PrefGroup) => unpackDraft(JSON.parse(JSON.stringify(packDraft(schema, SOURCE))), SOURCE);

describe('a schema draft', () => {
  it('comes back equal, with the code it held and the numbers JSON cannot write', () => {
    const back = round(setAttribute(SOURCE, 'view/snap', 'name', 'Snap to grid'));
    expect(nodeAt(back, 'view/snap')).toMatchObject({ name: 'Snap to grid', default: false });
    expect((nodeAt(back, 'view/snap') as { encoding: unknown }).encoding).toBe(enc);
    expect(nodeAt(back, 'view/cut')).toMatchObject({ max: Infinity });
  });

  it('comes back equal holding plain data whose keys are the ones it writes for itself', () => {
    const table = { $type: 'x', $unset: ['a'], $num: '1', $stub: true, $from: 'here', $data: 2, inner: { $num: 'NaN' } };
    const back = round(setAttribute(SOURCE, 'view/cut', 'default', table));
    expect((nodeAt(back, 'view/cut') as { default: unknown }).default).toEqual(table);
  });

  it('comes back equal holding settings keyed by the markers it writes for itself', () => {
    const leaf = (name: string) => ({ kind: 'number', name, description: '', default: 1 }) as const;
    const marked: PrefGroup = { name: 'Root', children: { $type: leaf('Type'), box: { name: 'Box', children: { $data: leaf('Data'), $num: leaf('Num') } } } };
    const back = unpackDraft(JSON.parse(JSON.stringify(packDraft(marked, marked))), marked);
    expect(back).toEqual(marked);
  });

  it('comes back holding a list made from a registered type whose object entry it left as the type has it', () => {
    const tags = { type: 'tags', kind: 'list', name: 'Tags', description: '', default: [], item: {
      kind: 'object', name: '', description: '', default: {}, children: { label: { kind: 'string', name: 'Label', description: '', default: '' } },
    } } as PrefLeaf;
    const schema: PrefGroup = { name: 'Root', children: { tags: { ...tags }, size: { kind: 'number', name: 'Size', description: '', default: 1 } } };
    const edited = setAttribute(schema, 'size', 'name', 'Weight');
    const back = unpackDraft(JSON.parse(JSON.stringify(packDraft(edited, schema, [tags]))), schema, [tags]);
    expect(back).toEqual(edited);
  });

  it('keeps a node’s code when the node was moved and re-keyed', () => {
    const moved = moveNodes(SOURCE, ['view/snap'], { parentPath: 'other', index: 0 }).root;
    const back = round(renameKey(moved, 'other/snap', 'stick'));
    expect((nodeAt(back, 'other/stick') as { encoding: unknown }).encoding).toBe(enc);
    expect(nodeAt(back, 'view/snap')).toBeUndefined();
  });

  it("keeps an edit to a field of a list's object entry when a field beside it holds code", () => {
    const check = () => true;
    const source: PrefGroup = { name: 'Root', children: { tags: { kind: 'list', name: 'Tags', description: '', default: [], item: {
      kind: 'object', name: '', description: '', default: {}, children: {
        label: { kind: 'string', name: 'Label', description: '', default: '', validate: check },
        size: { kind: 'number', name: 'Size', description: '', default: 1 },
      },
    } } } } as PrefGroup;
    const edited = setAttribute(source, 'tags/size', 'name', 'Weight');
    const back = unpackDraft(JSON.parse(JSON.stringify(packDraft(edited, source))), source);
    expect(nodeAt(back, 'tags/size')).toMatchObject({ name: 'Weight' });
    expect((nodeAt(back, 'tags/label') as unknown as { validate: unknown }).validate).toBe(check);
  });

  it('keeps the order of a group’s children', () => {
    const back = round(moveNodes(SOURCE, ['view/cut'], { parentPath: 'view', index: 0 }).root);
    expect(Object.keys((nodeAt(back, 'view') as PrefGroup).children)).toEqual(['cut', 'snap']);
  });

  it('drops an attribute whose code the source no longer holds', () => {
    const packed = JSON.parse(JSON.stringify(packDraft(SOURCE, SOURCE)));
    const bare: PrefGroup = { name: 'Root', children: { view: { name: 'View', children: {
      snap: { kind: 'boolean', name: 'Snap', description: '', default: false },
    } } } };
    expect(nodeAt(unpackDraft(packed, bare), 'view/snap')).not.toHaveProperty('encoding');
  });

  it('opens without its steps when the steps saved beside it do not read as steps', () => {
    const held = new Map<string, string>();
    const storage = { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => void held.set(k, v), removeItem: (k: string) => void held.delete(k) };
    const schema = setAttribute(SOURCE, 'view/snap', 'name', 'Stick');
    writeLocal('k', { savedAt: 5, schema: packDraft(schema, SOURCE), steps: { schemas: {} } }, storage);
    const opened = openDraft('k', SOURCE, storage);
    expect(opened?.stacks).toBeNull();
    expect(nodeAt(opened!.schema, 'view/snap')).toMatchObject({ name: 'Stick', encoding: enc });
  });

  it('reopens against a source whose metadata holds a bigint, the bigint kept', () => {
    const held = new Map<string, string>();
    const storage = { getItem: (k: string) => held.get(k) ?? null, setItem: (k: string, v: string) => void held.set(k, v), removeItem: (k: string) => void held.delete(k) };
    const source = setAttribute(SOURCE, 'view/cut', 'meta', { externalId: 123n });
    writeLocal('k', { savedAt: 5, schema: packDraft(setAttribute(source, 'view/cut', 'name', 'Trim'), source), source: packDraft(source, source) }, storage);
    const opened = openDraft('k', source, storage);
    expect(nodeAt(opened!.schema, 'view/cut')).toMatchObject({ name: 'Trim', meta: { externalId: 123n } });
  });

  describe('with its steps', () => {
    const a = setAttribute(SOURCE, 'view/snap', 'name', 'One');
    const b = setAttribute(a, 'view/snap', 'name', 'Two');
    const c = setAttribute(b, 'view/snap', 'name', 'Three');
    const swap = (before: PrefGroup, after: PrefGroup) => ({ name: SWAP, args: { before, after } });
    const entry = (id: number, before: PrefGroup, after: PrefGroup) => ({ id, label: 'edit schema', forwardOps: [swap(before, after)], baseOps: [swap(before, after)] });
    const stacks: SerializedHistory = {
      version: 1, nextEntryId: 4, droppedEntries: 0,
      undoStack: [entry(1, SOURCE, a), entry(2, a, b)],
      redoStack: [entry(3, b, c)],
    };
    const through = (keep?: number) => unpackSteps(JSON.parse(JSON.stringify(packSteps(stacks, b, SOURCE, keep))), SOURCE)!;

    it('writes each schema once, and the source not at all', () => {
      const stored = packSteps(stacks, b, SOURCE);
      expect(stored.schemas).toHaveLength(4);
      expect(stored.schemas.filter((x) => x === null)).toHaveLength(1);
    });

    it('comes back with every step sharing its neighbours’ schemas, the first leaving the source itself', () => {
      const { current, stacks: back } = through();
      const args = (e: { forwardOps: { args: unknown }[] }) => e.forwardOps[0]!.args as { before: PrefGroup; after: PrefGroup };
      const [first, second] = back.undoStack.map(args);
      expect(first!.before).toBe(SOURCE);
      expect(second!.before).toBe(first!.after);
      expect(current).toBe(second!.after);
      expect(args(back.redoStack[0]!).before).toBe(current);
      expect(nodeAt(args(back.redoStack[0]!).after, 'view/snap')).toMatchObject({ name: 'Three', encoding: enc });
    });

    it('keeps only the steps nearest where the editor stands', () => {
      const { stacks: back } = through(1);
      expect(back.undoStack.map((e) => e.id)).toEqual([2]);
      expect(back.redoStack.map((e) => e.id)).toEqual([3]);
    });

    it('reads as nothing when a step names a schema that is not there', () => {
      const stored = packSteps(stacks, b, SOURCE);
      expect(unpackSteps({ ...stored, schemas: stored.schemas.slice(0, 2) }, SOURCE)).toBeNull();
    });

    it('reads as nothing when a step names something in its list that is no schema', () => {
      const stored = JSON.parse(JSON.stringify(packSteps(stacks, b, SOURCE))) as StoredSteps;
      const named = (before: unknown): StoredSteps => {
        const [first, ...rest] = stored.stacks.undoStack;
        const op = { ...first!.forwardOps[0]!, args: { ...(first!.forwardOps[0]!.args as object), before } };
        return { ...stored, stacks: { ...stored.stacks, undoStack: [{ ...first!, forwardOps: [op] }, ...rest] } };
      };
      expect(unpackSteps(named('length'), SOURCE)).toBeNull();
      expect(unpackSteps({ ...named(stored.schemas.length), schemas: [...stored.schemas, 5] }, SOURCE)).toBeNull();
    });
  });
});
