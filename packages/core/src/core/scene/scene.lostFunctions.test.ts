import { describe, expect, it, vi } from 'vitest';
import { createScene } from './scene';
import type { Scene } from './types';
import { POSE, type Data, type Layer } from './testing/makeScene';

const warn = vi.hoisted(() => vi.fn<(channel: string, message: string) => void>());
vi.mock('@weasel-js/routing', async (actual) => ({ ...(await actual<typeof import('@weasel-js/routing')>()), dwarn: warn }));

describe('a function no registry held, read back from a saved history', () => {
  const layout = { snap: { pickTarget: () => null }, childPoses: () => new Map(), getDropTargets: () => [], reflowPoses: () => new Map(), commitDrop: () => [] };
  const keyed = { ...layout };
  const make = () => createScene<Data, Layer>({ systemLayers: [{ id: 'structures' }], registry: { layout: { keyed } } });
  const group = { kind: 'group', layer: 'structures', pose: POSE, data: { label: 'g' } } as const;

  /** `a`'s document and history through JSON, and the warnings of what `step` then does to it. */
  function reloaded(a: Scene<Data, Layer>) {
    const b = make();
    b.loadState(JSON.parse(JSON.stringify(a.toJSON())));
    b.restoreHistory(JSON.parse(JSON.stringify(a.serializeHistory())));
    const warned = (step: () => void): string => {
      warn.mockClear();
      step();
      return warn.mock.calls.map((c) => c.join(' ')).join('\n');
    };
    return { b, warned };
  }

  it('is missed by the redo of an add and by the undo of a removal, each with a warning', () => {
    const a = make();
    const g = a.add({ ...group, derivePose: () => null, dependsOn: 'children' });
    a.undo();
    const redone = reloaded(a);
    expect(redone.warned(() => redone.b.redo())).toMatch(/kit:add: node ".*" restored without its derived pose/);
    expect(redone.b.get(g)).toBeDefined();
    a.redo();
    expect(a.get(g)?.derivePose).toBeDefined();
    a.remove(g);
    const undone = reloaded(a);
    expect(undone.warned(() => undone.b.undo())).toMatch(/kit:remove: node ".*" restored without its derived pose/);
    expect(undone.b.get(g)).toBeDefined();
    a.undo();
    expect(a.get(g)?.derivePose).toBeDefined();
  });

  it('is missed by either side of a layout change, where a registered layout and none at all are not', () => {
    const a = make();
    const g = a.add(group);
    a.setLayout(g, layout);
    a.setLayout(g, 'keyed');
    a.setLayout(g, layout);
    a.setLayout(g, null);
    const { b, warned } = reloaded(a);
    const lost = /kit:setLayout: node ".*" restored without its layout/;
    expect(warned(() => b.undo())).toMatch(lost);
    expect(b.layoutOf(g)).toBeNull();
    expect(warned(() => b.undo())).toBe('');
    expect(b.layoutOf(g)).toBe(keyed);
    expect(warned(() => b.undo())).toMatch(lost);
    expect(warned(() => b.undo())).toBe('');
    expect(b.layoutOf(g)).toBeNull();
    expect(warned(() => b.redo())).toMatch(lost);
    a.undo();
    expect(a.layoutOf(g)).toBe(layout);
  });
});
