// Checked by the typecheck, never run: an insert's extras are a kind `InsertExtrasByKind` declares, with that kind's
// own fields, read through the published entry.
import type { InsertExtras, InsertExtrasCommon } from '@weasel-js/core';

declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    typetestCrate: { kind: 'typetestCrate'; slats: number } & InsertExtrasCommon;
  }
}

const at = { x: 0, y: 0 };

// The kit's kinds, with their geometry and the fields every kind may carry.
export const line: InsertExtras = { kind: 'line', a: at, b: at, minSize: { width: 1, height: 1 }, style: { fill: null } };
export const polygon: InsertExtras = { kind: 'polygon', sides: 5, rotation: 0 };
// @ts-expect-error a polygon names its side count and rotation
export const polygonBare: InsertExtras = { kind: 'polygon' };
// @ts-expect-error a line names both ends
export const lineBare: InsertExtras = { kind: 'line' };
// @ts-expect-error a path carries its path
export const pathBare: InsertExtras = { kind: 'path', closed: true };
// @ts-expect-error no extras are declared for this kind
export const undeclared: InsertExtras = { kind: 'typetestUndeclared' };

// A kind a consumer declares passes, held to what it declared.
export const crate: InsertExtras = { kind: 'typetestCrate', slats: 3, style: { strokeWidth: 2 } };
// @ts-expect-error a crate counts its slats
export const crateBare: InsertExtras = { kind: 'typetestCrate' };
