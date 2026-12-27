import { describe, it, expect } from 'vitest';
import { createEmitter } from '@weasel-js/registry';
import { createNotices } from './notices';
import type { DevtoolsArea, PageMessage } from './protocol';
import type { DevtoolsRoot } from './root';

function fakeRoot(): DevtoolsRoot & { change(area: DevtoolsArea): void; renamed(): void; dimension: '2d' | '3d'; label: string } {
  const changes = createEmitter<[area: DevtoolsArea]>();
  const infos = createEmitter();
  const versions = { scene: 0, selection: 0, view: 0, tool: 0, trace: 0, registry: 0, history: 0 };
  const watch = () => () => {};
  return {
    id: 'r',
    source: { trace: { watch }, coords: { watch } } as unknown as DevtoolsRoot['source'],
    dimension: '2d',
    label: 'r',
    info() { return { id: 'r', label: this.label, dimension: this.dimension }; },
    probes: new Map(),
    version: (area) => versions[area],
    notify: () => {},
    subscribe: changes.subscribe,
    subscribeInfo: infos.subscribe,
    renamed() { infos.emit(); },
    change(area) {
      versions[area]++;
      changes.emit(area);
    },
  };
}

describe('createNotices', () => {
  it('keeps a change made while a flush is sending, for the next flush', () => {
    const root = fakeRoot();
    const queued: Array<() => void> = [];
    const sent: PageMessage[] = [];
    const notices = createNotices(() => root, (f) => queued.push(f), (m) => {
      sent.push(m);
      // A panel answering in the same call stack can change the root again.
      if (sent.length === 1) root.change('selection');
    });
    notices.follow(root);
    root.change('scene');
    queued.shift()!();
    expect(queued).toHaveLength(1);
    queued.shift()!();
    expect(sent.map((m) => m.type === 'changed' && Object.keys(m.areas))).toEqual([['scene'], ['selection']]);
  });

  it('announces a root again when its dimension changes after it was followed', () => {
    const root = fakeRoot();
    const sent: PageMessage[] = [];
    const notices = createNotices(() => root, (f) => f(), (m) => sent.push(m));
    notices.follow(root);
    root.change('scene');
    expect(sent.map((m) => m.type)).toEqual(['changed']);
    root.dimension = '3d';
    root.change('scene');
    expect(sent.slice(1)).toMatchObject([{ type: 'root-added', root: { id: 'r', dimension: '3d' } }, { type: 'changed' }]);
  });
});

describe('createNotices, on a root whose label changes alone', () => {
  it('announces the root again with no changed areas', () => {
    const root = fakeRoot();
    const sent: PageMessage[] = [];
    const notices = createNotices(() => root, (f) => f(), (m) => sent.push(m));
    notices.follow(root);
    root.label = 'renamed';
    root.renamed();
    expect(sent).toEqual([expect.objectContaining({ type: 'root-added', root: expect.objectContaining({ label: 'renamed' }) })]);
  });
});

describe('createNotices, when announcing a root removes it', () => {
  it('sends no change notice for the removed root', () => {
    const root = fakeRoot();
    const sent: PageMessage[] = [];
    let live: DevtoolsRoot | undefined = root;
    const notices = createNotices(() => live, (f) => f(), (m) => {
      sent.push(m);
      if (m.type === 'root-added') { live = undefined; notices.take([root]); }
    });
    notices.follow(root);
    root.label = 'renamed';
    root.change('scene');
    expect(sent.map((m) => m.type)).toEqual(['root-added']);
  });
});

describe('createNotices, following a root whose source runs the app', () => {
  /** A root whose three recording watches count what they hold, with `at` run as the last is taken. */
  function watched(at: () => void) {
    const root = fakeRoot();
    let held = 0;
    const watch = () => { held++; return () => { held--; }; };
    Object.assign(root.source, { trace: { watch }, coords: { watch }, history: { watch: () => { at(); return watch(); } } });
    return { root, held: () => held };
  }

  it('holds nothing when the root is let go of partway', () => {
    const { root, held } = watched(() => { for (const release of notices.take([root])) release(); });
    const notices = createNotices(() => root, (f) => f(), () => {});
    notices.follow(root);
    expect(held()).toBe(0);
    expect(notices.roots()).toEqual([]);
  });

  it('holds nothing when following throws, and can follow the root later', () => {
    let broken = true;
    const { root, held } = watched(() => { if (broken) throw new Error('not ready'); });
    const notices = createNotices(() => root, (f) => f(), () => {});
    expect(() => notices.follow(root)).toThrow('not ready');
    expect(held()).toBe(0);
    broken = false;
    notices.follow(root);
    expect(held()).toBe(3);
  });
});
