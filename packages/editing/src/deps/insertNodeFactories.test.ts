import { describe, expect, expectTypeOf, it } from 'vitest';
import type { DragSample, WorldPoint } from '@weasel-js/routing';
import { createNodeKindPreset, type InsertExtras, type InsertExtrasByKind, type InsertNodeFactories, type InsertNodeFactory } from '@weasel-js/core';

// Every check here is enforced by `npm run typecheck`; the runtime body only
// keeps vitest from reporting an empty file.

describe('InsertNodeFactories', () => {
  it("hands a kit kind's entry that kind's own extras", () => {
    const factories: InsertNodeFactories = {
      pencil: (_bounds, extras) => {
        expectTypeOf(extras.samples).toEqualTypeOf<ReadonlyArray<DragSample>>();
        return extras.samples.length < 2 ? null : { data: { n: extras.samples.length } };
      },
      line: (_bounds, { a, b }) => {
        expectTypeOf(a).toEqualTypeOf<WorldPoint>();
        return { data: { a, b } };
      },
    };
    const built = factories.pencil!({ x: 0, y: 0, width: 1, height: 1 }, { kind: 'pencil', samples: [{ x: 0, y: 0 }, { x: 1, y: 1 }] });
    expect(built).toEqual({ data: { n: 2 } });
  });

  it("gives a custom kind its declared extras and accepts a factory written for any extras", () => {
    const any: InsertNodeFactory = (_bounds, extras) => ({ data: { kind: extras.kind } });
    const factories: InsertNodeFactories = {
      sticky: (_bounds, extras) => {
        expectTypeOf(extras).toEqualTypeOf<InsertExtrasByKind['sticky']>();
        return { data: {} };
      },
      pearl: any,
      rect: any,
      pencil: any,
    };
    expect(factories.rect).toBe(any);
  });

  it("refuses an entry written for another kind's extras", () => {
    const pencilOnly: InsertNodeFactory<Extract<InsertExtras, { kind: 'pencil' }>> = () => null;
    // @ts-expect-error: `line` hands its entry `{ a, b }`, not samples
    const factories: InsertNodeFactories = { line: pencilOnly };
    expect(factories.line).toBe(pencilOnly);
  });
});

it('rejects a factory for a different custom kind', () => {
  const gemOnly: InsertNodeFactory<{ kind: 'memberGem'; members: readonly string[] }> =
    (_bounds, extras) => ({ data: extras.members.length });
  // @ts-expect-error: pearl inserts do not supply gem members
  const factories: InsertNodeFactories = { pearl: gemOnly };
  expect(factories).toHaveProperty('pearl', gemOnly);

  // @ts-expect-error: the preset's insert factory must match its kind
  const preset = createNodeKindPreset({ id: 'pearl', kind: 'pearl', matches: () => false, insert: gemOnly });
  expect(preset.insertNodeFactories).toHaveProperty('pearl', gemOnly);
});

it('requires a declaration to register an insert factory', () => {
  const open: InsertNodeFactory = () => null;
  // @ts-expect-error: no extras are declared for this kind
  const factories: InsertNodeFactories = { undeclared: open };
  expect(factories).toHaveProperty('undeclared', open);
});

declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    memberGem: { kind: 'memberGem'; members: readonly string[] };
    pearl: { kind: 'pearl' };
  }
}
