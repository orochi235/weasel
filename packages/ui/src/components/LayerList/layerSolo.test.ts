import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally } from '../../pbt.fixture';
import type { LayerListItem } from './layerListProps';
import { soloLayer } from './layerSolo';

const TREE: LayerListItem[] = [
  { id: 'g', label: 'Group', visible: false, children: [{ id: 'g1', label: 'One' }, { id: 'g2', label: 'Two' }] },
  { id: 'b', label: 'Beta' },
  { id: 'bg', label: 'Background', fixed: true },
];

describe('soloLayer', () => {
  it('shows a nested layer alone, with its container, and leaves fixed rows alone', () => {
    expect(soloLayer(TREE, 'g1', 'visible')).toEqual({ g: true, g2: false, b: false });
  });

  it('leaves the layers inside the one shown alone as they are', () => {
    expect(soloLayer(TREE, 'g', 'visible')).toEqual({ g: true, b: false });
  });

  it('shows every layer again when the layer is already alone', () => {
    const alone = [{ ...TREE[0]!, visible: true }, { ...TREE[1]!, visible: false }, TREE[2]!];
    expect(soloLayer(alone, 'g', 'visible')).toEqual({ b: true });
  });

  it('changes nothing when a hidden container around the layer has no toggle', () => {
    for (const lock of [{ hideable: false }, { fixed: true }]) {
      const tree: LayerListItem[] = [
        { id: 'g', label: 'Group', visible: false, ...lock, children: [{ id: 'g1', label: 'One' }] },
        { id: 'b', label: 'Beta' },
      ];
      expect(soloLayer(tree, 'g1', 'visible')).toEqual({});
    }
  });

  it('still solos inside a shown container that has no toggle', () => {
    const tree: LayerListItem[] = [
      { id: 'g', label: 'Group', hideable: false, children: [{ id: 'g1', label: 'One' }, { id: 'g2', label: 'Two' }] },
      { id: 'b', label: 'Beta' },
    ];
    expect(soloLayer(tree, 'g1', 'visible')).toEqual({ g2: false, b: false });
  });

  it('locks a layer alone, its container unlocked', () => {
    const locked = TREE.map((it) => ({ ...it, locked: true }));
    expect(soloLayer(locked, 'b', 'locked')).toEqual({ g: false });
    expect(soloLayer(TREE, 'g1', 'locked')).toEqual({ g1: true });
  });
});

describe('soloLayer with dependsOn', () => {
  // A child tagged to an upper layer while its parent group sits on the lower one.
  const crossed = (group: Partial<LayerListItem> = {}): LayerListItem[] => [
    { id: 'lower', label: 'Lower', children: [{ id: 'grp', label: 'Group', ...group }, { id: 'other', label: 'Other' }] },
    { id: 'upper', label: 'Upper', children: [{ id: 'box', label: 'Box', dependsOn: ['grp'] }, { id: 'peer', label: 'Peer' }] },
  ];

  it('keeps the rows the target depends on shown, with their containers', () => {
    expect(soloLayer(crossed(), 'box', 'visible')).toEqual({ other: false, peer: false });
  });

  it('keeps what a row on the path depends on too', () => {
    const tree: LayerListItem[] = [
      { id: 'lower', label: 'Lower', children: [{ id: 'grp', label: 'Group' }, { id: 'other', label: 'Other' }] },
      { id: 'upper', label: 'Upper', children: [{ id: 'box', label: 'Box', dependsOn: ['grp'], children: [{ id: 'kid', label: 'Kid' }] }] },
    ];
    expect(soloLayer(tree, 'kid', 'visible')).toEqual({ other: false });
  });

  it('shows a hidden row the target depends on', () => {
    expect(soloLayer(crossed({ visible: false }), 'box', 'visible')).toEqual({ grp: true, other: false, peer: false });
  });

  it('changes nothing when a row it depends on is hidden with no toggle', () => {
    expect(soloLayer(crossed({ visible: false, hideable: false }), 'box', 'visible')).toEqual({});
  });

  it('ignores dependsOn for the lock column', () => {
    expect(soloLayer(crossed(), 'box', 'locked')).toEqual({ box: true });
  });

  const row = (id: string, more: Partial<LayerListItem> = {}): LayerListItem => ({ id, label: id, ...more });

  it('keeps what a row the target depends on depends on, round a cycle too, and turns the rest back on after', () => {
    const tree = (rest: boolean): LayerListItem[] => [
      row('detail', { dependsOn: ['carrier', 'nowhere'] }), row('carrier', { dependsOn: ['base'] }), row('base', { dependsOn: ['detail'] }),
      row('rest', { visible: rest }),
    ];
    expect(soloLayer(tree(true), 'detail', 'visible')).toEqual({ rest: false });
    expect(soloLayer(tree(false), 'detail', 'visible')).toEqual({ rest: true });
  });

  it('keeps what the layers showing inside the target depend on', () => {
    const tree = (kid: Partial<LayerListItem>, base: Partial<LayerListItem> = {}): LayerListItem[] => [
      row('folder', { children: [row('detail', { dependsOn: ['base'], ...kid })] }),
      row('branch', { children: [row('base', base), row('other')] }),
    ];
    expect(soloLayer(tree({}), 'folder', 'visible')).toEqual({ other: false });
    expect(soloLayer(tree({ visible: false }), 'folder', 'visible')).toEqual({ branch: false, base: false, other: false });
    // The folder itself can still show.
    expect(soloLayer(tree({}, { visible: false, hideable: false }), 'folder', 'visible')).toEqual({ other: false });
  });

  it('shows every row the target needs in any tree, or changes nothing', async () => {
    const IDS = ['a', 'b', 'c', 'd', 'e', 'f'];
    const spec = fc.record({
      parent: fc.nat(), nested: fc.boolean(), visible: fc.boolean(), hideable: fc.boolean(), dependsOn: fc.subarray(IDS, { maxLength: 2 }),
    });
    const t = tally();
    await fc.assert(fc.property(fc.array(spec, { minLength: IDS.length, maxLength: IDS.length }), fc.constantFrom(...IDS), (specs, id) => {
      const rows = specs.map((it, i): LayerListItem => ({
        id: IDS[i]!, label: IDS[i]!, visible: it.visible, hideable: it.hideable || IDS[i] === id, dependsOn: it.dependsOn, children: [],
      }));
      // Each row sits under an earlier one or at the top level.
      const parentOf = new Map(specs.flatMap((it, i) => (it.nested && i > 0 ? [[IDS[i]!, IDS[it.parent % i]!] as const] : [])));
      const byId = new Map(rows.map((it) => [it.id, it]));
      for (const [kid, parent] of parentOf) byId.get(parent)!.children!.push(byId.get(kid)!);
      const changes = soloLayer(rows.filter((it) => !parentOf.has(it.id)), id, 'visible');
      if (Object.keys(changes).length === 0) return;
      const inside = (at: string | undefined): boolean => at !== undefined && (at === id || inside(parentOf.get(at)));
      const seen = new Set<string>();
      const check = (at: string): void => {
        if (seen.has(at)) return;
        seen.add(at);
        // A row inside the target keeps its own state.
        if (at === id || !inside(at)) expect(changes[at] ?? byId.get(at)!.visible, at).toBe(true);
        t.count('needed');
        for (const need of [parentOf.get(at), ...byId.get(at)!.dependsOn!]) if (need !== undefined) check(need);
      };
      check(id);
      for (const key of Object.keys(changes)) expect(key === id || !inside(key)).toBe(true);
    }), runs(300));
    t.atLeast('needed', 100);
  });
});
