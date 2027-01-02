import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { prefLeafAt } from '@weasel-js/prefs-schema';
import { prefAutoValue, prefCanAuto, prefIsAtReset, prefResetOf, prefResets } from './autoReset';
import { SCHEMA, make, type Path } from './store.auto.fixture';

const PATHS: readonly Path[] = ['view.size', 'view.gap', 'view.grid', 'name'];
const leafAt = (path: Path) => prefLeafAt(SCHEMA, path)!;
const nodeAt = (path: string) => (path === 'view' ? SCHEMA.children.view : leafAt(path as Path));
const VALUES: Record<Path, fc.Arbitrary<unknown>> = {
  'view.size': fc.integer({ min: 0, max: 100 }),
  'view.gap': fc.integer({ min: 0, max: 100 }),
  'view.grid': fc.boolean(),
  name: fc.string({ maxLength: 4 }),
};

type Step = { op: 'set'; path: Path; value: unknown } | { op: 'auto'; path: Path; next: boolean } | { op: 'reset'; path: string };
const step: fc.Arbitrary<Step> = fc.oneof(
  fc.constantFrom(...PATHS).chain((path) => VALUES[path].map((value): Step => ({ op: 'set', path, value }))),
  fc.record({ op: fc.constant('auto' as const), path: fc.constantFrom(...PATHS), next: fc.boolean() }),
  fc.record({ op: fc.constant('reset' as const), path: fc.constantFrom<string>(...PATHS, 'view') }),
);

describe('a prefs store against the one rule', () => {
  it('reads each leaf as `prefAutoValue` while auto, and as `prefResetOf` after a reset', async () => {
    await fc.assert(
      fc.property(fc.array(step, { maxLength: 12 }), (steps) => {
        const { store } = make();
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        // The model: each leaf's pinned value, or `auto`.
        const model = new Map<Path, { auto: boolean; value: unknown }>(PATHS.map((p) => [p, prefResetOf(leafAt(p))]));
        for (const s of steps) {
          if (s.op === 'set') {
            store.set(s.path, s.value as never);
            model.set(s.path, { auto: false, value: s.value });
          } else if (s.op === 'auto') {
            const was = model.get(s.path)!;
            store.setAuto(s.path, s.next);
            if (prefCanAuto(leafAt(s.path)) && was.auto !== s.next) {
              model.set(s.path, { auto: s.next, value: s.next ? undefined : (prefAutoValue(leafAt(s.path)) ?? leafAt(s.path).default) });
            }
          } else {
            store.reset(s.path);
            for (const r of prefResets(nodeAt(s.path), s.path)) model.set(r.path as Path, { auto: r.auto, value: r.value });
          }
        }
        warn.mockRestore();
        for (const path of PATHS) {
          const want = model.get(path)!;
          const leaf = leafAt(path);
          expect(store.isAuto(path)).toBe(want.auto);
          expect(store.get(path)).toEqual(want.auto ? prefAutoValue(leaf) : want.value);
          expect(prefIsAtReset(leaf, { auto: store.isAuto(path), value: store.get(path) })).toBe(
            prefIsAtReset(leaf, want),
          );
        }
      }),
    );
  });
});
