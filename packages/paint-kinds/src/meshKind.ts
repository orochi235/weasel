import type { IconRef } from '@weasel-js/icons';
import type { Paint } from '@weasel-js/paint';
import {
  isValidPatch, meshDrawKind, meshFromStops, meshGradientXml, meshStops, seedMeshPatch,
  type MeshGradientPaint, type MeshPatch,
} from '@weasel-js/renderer/mesh';
import type { PaintKindEntry } from './paintKindEntry';

// `asPaint`'s cast both ways, kept local: this module must import nothing
// stateful, or `meshKindLazy`'s self-contained copy would duplicate it.
const asMesh = (fill: Paint): MeshGradientPaint => fill as unknown as MeshGradientPaint;
const asFill = (mesh: MeshGradientPaint): Paint => mesh as unknown as Paint;

/** The `mesh-gradient` kind's registry entry. Importing
 *  `@weasel-js/paint-kinds/mesh` registers it; the paint-kind registry loads
 *  it on demand otherwise. */
export const meshGradientKind: PaintKindEntry = {
  ...meshDrawKind,
  label: 'Mesh',
  // Written as library mode emits `icon('mesh')`: the call would pull the icons package into meshKindLazy.
  icon: /* @icon */ 'paint-kinds:mesh' as IconRef,
  seed: (color) => asFill(seedMeshPatch(color)),
  // The first corner of the first patch drawn: a mesh has no single color, and
  // this is the one a fallback swatch and an SVG paint fallback both read.
  colorOf: (paint) => drawnPatches(asMesh(paint))[0]?.colors[0],
  stopsOf: (paint) => meshStops({ ...asMesh(paint), patches: drawnPatches(asMesh(paint)) }),
  fromStops: (stops) => asFill(meshFromStops(stops)),
  toSvg: (id, fill) => meshGradientXml(id, asMesh(fill)),
};

/** The patches the renderer draws, tolerating a mesh read from a document with its lists missing. */
function drawnPatches(mesh: Partial<MeshGradientPaint>): MeshPatch[] {
  return (mesh.patches ?? []).filter((p) => Array.isArray(p?.points) && Array.isArray(p.colors) && isValidPatch(p));
}
