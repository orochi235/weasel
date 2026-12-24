import {
  axisUnits, resolveUnit, type PlaneUnits, type UnitScope,
} from '@weasel-js/core';
import { lengthInRoot, unitScale, type UnitSystem } from '@weasel-js/quantity';
import { resolveGridLines, type GridLength, type GridLines, type GridSpacing } from './axes';

/** How a grid reads the unit scopes a scene's containers declare
 *  (`GroupNode.units`). */
export interface GridScopes {
  /** The scene's outermost scope, as `sceneUnitScopes` is handed it. The grid's
   *  `spacing` is read in its system, in place of `unitSystem`. */
  root: UnitScope;
  /** The grid inside a container's scope, written in that scope's units.
   *  Default: the grid's `spacing`, read there, so a bare 10 is ten of its
   *  base units. */
  spacing?: (scope: UnitScope) => GridSpacing;
}

/** A length, in world units, as `read` resolves it. Grid lengths are
 *  measured from the grid's origin, so a unit that disagrees about zero
 *  moves them nowhere. */
function span(v: GridLength, read: (v: GridLength) => number): number {
  const zero = typeof v === 'number' ? 0 : { ...v, value: 0 };
  return read(v) - read(zero);
}

/**
 * A grid's lines in world units: read in `chain` (the root alone where it is
 * absent or empty) when `scopes` is given, else against `unitSystem`. What every grid reader
 * that takes both asks.
 */
export function gridLines(
  spacing: GridSpacing,
  unitSystem: PlaneUnits | undefined,
  scopes: GridScopes | undefined,
  chain?: readonly UnitScope[],
): GridLines {
  if (!scopes) return resolveGridLines(spacing, (v, axis) => span(v, (u) => resolveUnit(u, axisUnits(unitSystem, axis))));
  return linesInChain(spacing, scopes, chain, false);
}

/** `spacing`'s lines read in `given`'s innermost scope, or the root's where it holds none, then scaled out with no
 *  scope's offset, as a spacing is a length. `outward` reads a tag the innermost system does not name in the innermost scope that does. */
function linesInChain(
  spacing: GridSpacing, { root }: GridScopes, given: readonly UnitScope[] | undefined, outward: boolean,
): GridLines {
  const chain = given?.length ? given : [root];
  return resolveGridLines(spacing, (v) => {
    const at = outward && typeof v !== 'number' && v.unit !== undefined ? namingScope(chain, v.unit) : chain.length;
    const scopes = chain.slice(0, at);
    return span(v, (u) => resolveUnit(u, scopes[scopes.length - 1]!.system)) * lengthInRoot(scopes);
  });
}

/** How many of `chain`'s scopes, outermost first, reach the innermost whose system names `unit`; all of them
 *  where none does, so the read fails naming the innermost system. */
function namingScope(chain: readonly UnitScope[], unit: string): number {
  for (let i = chain.length; i > 0; i--) if (names(chain[i - 1]!.system, unit)) return i;
  return chain.length;
}

function names(system: UnitSystem, unit: string): boolean {
  try {
    unitScale(system, unit);
    return true;
  } catch {
    return false;
  }
}

/** A container's lattice in its own coordinates: its `own` grid (`gridOf`;
 *  `null` for none), else the one its scope gives (`scopes.spacing`), else
 *  the grid's `spacing`, read in `chain`. A tag in that last the container's
 *  system does not name is read in the scope around it that does, as the
 *  root's spacing was written there. */
export function containerLines(
  own: GridSpacing | null | undefined,
  spacing: GridSpacing,
  unitSystem: PlaneUnits | undefined,
  scopes: GridScopes | undefined,
  chain: readonly UnitScope[] | undefined,
): GridLines | null {
  if (own === null) return null;
  if (own !== undefined) return gridLines(own, unitSystem, scopes, chain);
  const inner = chain && chain.length > 1 ? chain[chain.length - 1]! : null;
  if (inner && scopes?.spacing) return gridLines(scopes.spacing(inner), unitSystem, scopes, chain);
  return scopes ? linesInChain(spacing, scopes, chain, true) : gridLines(spacing, unitSystem, undefined);
}
