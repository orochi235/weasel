/** `<clipPath>` definitions, and the clip an element's `clip-path` names. */

import { type Path, transformPath } from '@weasel-js/core';
import { pathIntersect } from '@weasel-js/geom/booleans';
import { atFragment } from './fragment';
import { IDENTITY_MATRIX, type Matrix, type SvgNode } from '../types';
import { multiply } from '../geometry/transform';
import { transformOf } from '../cssAnimation/cssGeometry';
import { ownOf, ownRaw, type ElementKind, type OwnRead } from '../cascade/own';
import { collectElementsByTag } from './elements';
import { styleValue, visibilityHides } from '../cascade/cascade';
import { styleAt } from '../cascade/styleAt';
import { readProperty } from '../properties/properties';
import { SUPPORTED_LEAF_TAGS, lowerLeaf } from '../read/lowerLeaf';
import { isPassedOver } from '../read/hiddenElement';
import { isStrokeOutline } from '../stroke/strokeOutlineSvg';
import { noteDropped } from '../cascade/dropped';
import { tagOf } from '../read/svgTag';

/** Element-id → the outline of a `<clipPath>` def, in the document's own
 *  user space. */
export type ClipTable = ReadonlyMap<string, Path>;

/**
 * Lower every `<clipPath>` in the document to one outline.
 *
 * SVG unions a `<clipPath>`'s shapes and a `Path` carries a single outline,
 * so only a def of one shape the kit lowers is modeled; the rest warn and clip
 * nothing, which shows the whole group rather than hiding it. A def with no
 * geometry, no shape or one of no size, hides all of what it clips. A
 * `clip-path` on the def or its shape cuts the outline to the clip it names; a
 * def that names itself, however indirectly, has no clip area.
 */
export function collectClipPaths(root: Element, onWarn: (m: string) => void): ClipTable {
  const defs = new Map<string, Element>();
  for (const [id, el] of collectElementsByTag(root, new Set(['clippath']))) if (!isStrokeOutline(el)) defs.set(id, el);
  const out = new Map<string, Path>();
  const settled = new Set<string>();
  // A clip a def names is lowered before it, so what is still unsettled then names that def in turn.
  const lookup = (id: string): Path | undefined => (defs.has(id) && !settled.has(id) ? NO_CLIP_AREA : out.get(id));
  // Walked with a stack of its own, so a chain of any length cannot overflow the call stack.
  const entered = new Set<string>();
  const pending = [...defs.keys()].reverse();
  while (pending.length > 0) {
    const id = pending[pending.length - 1]!;
    if (!entered.has(id)) {
      entered.add(id);
      pending.push(...clipsNamedBy(defs.get(id)!).filter((named) => defs.has(named) && !entered.has(named)));
      continue;
    }
    pending.pop();
    if (settled.has(id)) continue;
    const path = lowerClipPath(id, defs.get(id)!, lookup, onWarn);
    settled.add(id);
    if (path) out.set(id, path);
  }
  return out;
}

/** Every id the `clip-path` of the `<clipPath>` `el`, or of a shape in it, may name. */
function clipsNamedBy(el: Element): string[] {
  const ids: string[] = [];
  const read = (e: Element, kind: 'clipPath' | 'clipShape'): void => {
    const ref = readProperty('clip-path', ownRaw(e, kind, 'clip-path'));
    if (ref && ref !== 'none') atFragment(ref.id, (id) => void ids.push(id));
  };
  read(el, 'clipPath');
  for (const c of Array.from(el.children)) if (CLIP_CONTENT.has(tagOf(c))) read(c, 'clipShape');
  return ids;
}

/** The outline of the `<clipPath>` `el`, the clips it and its shape name taken from `lookup`; undefined, with a
 *  warning, where it is not modeled. */
function lowerClipPath(
  id: string, el: Element, lookup: (id: string) => Path | undefined, onWarn: (m: string) => void,
): Path | undefined {
  const units = el.getAttribute('clipPathUnits');
  if (units && units !== 'userSpaceOnUse') {
    onWarn(`<clipPath id="${id}"> uses clipPathUnits="${units}", which is not modeled`);
    return undefined;
  }
  const shape = soleShape(id, el, onWarn);
  if (shape === null) return NO_CLIP_AREA;
  if (!shape) return undefined;
  noteDropped(el, 'clipPath');
  noteDropped(shape, 'clipShape');
  const local = multiply(
    transformOf(el, onWarn),
    transformOf(shape, onWarn),
  );
  const path = lowerLeaf(shape, tagOf(shape), local, onWarn);
  if (!path) return NO_CLIP_AREA;
  const evenodd = styleValue(styleAt(shape), 'clip-rule') === 'evenodd' && path.kind === 'polygon';
  const outline: Path = evenodd ? { ...path, fillRule: 'evenodd' } : path;
  // The shape's clip is in its own user space; the def's, in that of the element it clips.
  const cuts = [namedClip(shape, 'clipShape', local, lookup, onWarn), namedClip(el, 'clipPath', IDENTITY_MATRIX, lookup, onWarn)]
    .filter((c): c is Path => c !== undefined);
  return cuts.length > 0 ? pathIntersect(outline, ...cuts) : outline;
}

/** The elements a `<clipPath>` takes its silhouette from. */
const CLIP_CONTENT = new Set([...SUPPORTED_LEAF_TAGS, 'use', 'text']);

/** A clip with no geometry, which hides all of what it clips. */
const NO_CLIP_AREA: Path = { kind: 'rect', x: 0, y: 0, width: 0, height: 0 };

/** Whether a `<clipPath>`'s child adds to its silhouette: not passed over, `display: none`, or hidden by a `visibility` it
 *  takes from the `<clipPath>` and its ancestors. */
function rendersInClip(c: Element): boolean {
  return !isPassedOver(c) && ownOf(c, 'clipShape', 'display') !== 'none' && !visibilityHides(styleAt(c));
}

/** The one shape a `<clipPath>` holds that the kit lowers; null for none, and undefined, with a warning, for any
 *  other content. */
function soleShape(id: string, el: Element, onWarn: (m: string) => void): Element | null | undefined {
  const shapes = Array.from(el.children).filter((c) => CLIP_CONTENT.has(tagOf(c)) && rendersInClip(c));
  if (shapes.length === 0) return null;
  if (shapes.length !== 1) {
    onWarn(`<clipPath id="${id}"> holds ${shapes.length} shapes; only a single-shape clip is modeled, so it clips nothing`);
    return undefined;
  }
  const tag = tagOf(shapes[0]);
  if (SUPPORTED_LEAF_TAGS.has(tag)) return shapes[0];
  onWarn(`<clipPath id="${id}"> holds a <${tag}>, which the kit does not lower into a clip; it clips nothing`);
  return undefined;
}

/** The kinds of element a clip cuts, as `OWN` says. */
export type ClippedKind = { [E in ElementKind]: 'clip-path' extends OwnRead<E> ? E : never }[ElementKind];

/** The outline a `clip-path` attribute names, in the element's own user space
 *  — the space `ctm` maps into, which is also where its children's geometry
 *  lands. */
export function clipFor(
  el: Element,
  kind: ClippedKind,
  ctm: Matrix,
  clips: ClipTable,
  onWarn: (m: string) => void,
): Path | undefined {
  return namedClip(el, kind, ctm, (id) => clips.get(id), onWarn);
}

/** The outline `el`'s `clip-path` names, looked up by `lookup`, mapped through `space`. */
function namedClip(
  el: Element, kind: ClippedKind, space: Matrix, lookup: (id: string) => Path | undefined, onWarn: (m: string) => void,
): Path | undefined {
  const raw = ownRaw(el, kind, 'clip-path');
  if (raw == null) return undefined;
  const ref = readProperty('clip-path', raw);
  if (ref === 'none') return undefined;
  if (!ref) {
    onWarn(`clip-path="${raw}" is not a url(#id) reference; the clip is dropped`);
    return undefined;
  }
  const path = atFragment(ref.id, lookup);
  if (!path) {
    onWarn(`clip-path references #${ref.id}, which no <clipPath> in the document defines`);
    return undefined;
  }
  return transformPath(path, space);
}

/** Groups made to clip a leaf, which stand for no element of their own. */
const clipWrappers = new WeakSet<SvgNode>();

/** A group clipping `leaf` by `clip`, standing for no element of its own: see {@link shapeOf}. */
export function clipWrapperOf(clip: Path, leaf: SvgNode | SvgNode[]): SvgNode {
  const wrapper: SvgNode = { kind: 'group', clip, children: Array.isArray(leaf) ? leaf : [leaf] };
  clipWrappers.add(wrapper);
  return wrapper;
}

/** The node standing for the element `node` was parsed from: the leaf inside a clip wrapper, else `node`. */
export function shapeOf(node: SvgNode): SvgNode {
  return clipWrappers.has(node) && node.kind === 'group' && node.children.length === 1 ? node.children[0] : node;
}
