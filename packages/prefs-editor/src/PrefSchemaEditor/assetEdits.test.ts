import { describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs';
import type { AssetSet } from '@weasel-js/prefs/edit';
import { createAssetEdits, type EditFollow } from './assetEdits';

const leaf = (name: string) => ({ kind: 'boolean', name, description: '', default: false }) as const;
const alias = (of: string) => ({ kind: 'alias', name: '', description: '', default: undefined, of }) as const;

function editsOver(root: PrefGroup, paths: readonly string[], keeps: boolean, expanded: ReadonlySet<string> = new Set()) {
  let assetSet: AssetSet = { assets: [{ id: 's', label: 'S', kind: 'schema', root }] };
  const follow = {
    selection: { set: vi.fn(), rebase: vi.fn() },
    setExpanded: vi.fn(),
    filtered: () => null,
    keepsSelection: () => keeps,
    select: vi.fn(),
    reveal: vi.fn(),
  } satisfies EditFollow;
  const edits = createAssetEdits(
    's', () => ({ assetSet, schema: assetSet.assets[0]!.root, paths }), (next) => { assetSet = next; },
    { can: () => false, of: () => leaf('') } as never, expanded, false, follow,
  );
  return { edits, follow };
}

describe('createAssetEdits', () => {
  it('puts back the selection a drop keeps when the drop leaves its node where it was', () => {
    const root: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', children: { grid: leaf('Grid'), snap: leaf('Snap') } } } };
    const { edits, follow } = editsOver(root, ['view/snap'], true);
    edits.moveTo(['view/snap'], { parentPath: 'view', index: 2 }, ['view/grid']);
    expect(follow.selection.set).toHaveBeenCalledWith(['view/grid']);
  });

  it('selects the next row that outlives a removal, past an alias it takes with it', () => {
    const root: PrefGroup = {
      name: 'Prefs',
      children: { view: { name: 'View', children: { grid: leaf('Grid'), echo: alias('view.grid'), snap: leaf('Snap') } } },
    };
    const { edits, follow } = editsOver(root, ['view/grid'], false, new Set(['view']));
    edits.remove();
    expect(follow.select).toHaveBeenCalledWith(['view/snap']);
  });

  it('opens every branch of a copied group, whether or not the drop selects it', () => {
    const root: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', children: { fx: { name: 'Effects', children: { grid: leaf('Grid') } } } } } };
    for (const keeps of [false, true]) {
      const { edits, follow } = editsOver(root, ['view'], keeps);
      edits.copyTo(['view'], { parentPath: null, index: 1 });
      expect([...follow.setExpanded.mock.calls[0]![0](new Set())]).toEqual(['view2', 'view2/fx']);
    }
  });
});
