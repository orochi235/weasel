/** `<clipPath>` definitions, and the clip an element's `clip-path` names. */

import { type Path, transformPath } from '@weasel-js/core';
import type { Matrix, SvgNode } from './types';
import { multiply, parseTransform } from './transform';
import { collectElementsByTag } from './elements';
import { ownProp, ownValue, styleValue, visibilityHides } from './cascade';
import { styleAt } from './styleAt';
import { CSS_WIDE_KEYWORDS, readProperty } from './properties';
import { SUPPORTED_LEAF_TAGS, lowerLeaf } from './lowerLeaf';
import { isStrokeOutline } from './strokeOutlineSvg';
import { tagOf } from './svgTag';

/** Element-id → the outline of a `<clipPath>` def, in the document's own
 *  user space. */
export type ClipTable = ReadonlyMap<string, Path>;

/**
 * Lower every `<clipPath>` in the document to one outline.
 *
 * SVG unions a `<clipPath>`'s shapes and a `Path` carries a single outline,
 * so only a def of one shape the kit lowers is modeled; the rest warn and clip
 * nothing, which shows the whole group rather than hiding it. A def with no
 * geometry, no shape or one of no size, hides all of what it clips.
 */
export function collectClipPaths(root: Element, onWarn: (m: string) => void): ClipTable {
  const out = new Map<string, Path>();
  for (const [id, el] of collectElementsByTag(root, new Set(['clippath']))) {
    if (isStrokeOutline(el)) continue;
    const units = el.getAttribute('clipPathUnits');
    if (units && units !== 'userSpaceOnUse') {
      onWarn(`<clipPath id="${id}"> uses clipPathUnits="${units}", which is not modeled`);
      continue;
    }
    const shape = soleShape(id, el, onWarn);
    if (shape === null) {
      out.set(id, NO_CLIP_AREA);
      continue;
    }
    if (!shape) continue;
    const local = multiply(
      parseTransform(el.getAttribute('transform'), onWarn),
      parseTransform(shape.getAttribute('transform'), onWarn),
    );
    const path = lowerLeaf(shape, tagOf(shape), local, onWarn);
    if (!path) {
      out.set(id, NO_CLIP_AREA);
      continue;
    }
    const evenodd = styleValue(styleAt(shape), 'clip-rule') === 'evenodd' && path.kind === 'polygon';
    out.set(id, evenodd ? { ...path, fillRule: 'evenodd' } : path);
  }
  return out;
}

/** The elements a `<clipPath>` takes its silhouette from. */
const CLIP_CONTENT = new Set([...SUPPORTED_LEAF_TAGS, 'use', 'text']);

/** A clip with no geometry, which hides all of what it clips. */
const NO_CLIP_AREA: Path = { kind: 'rect', x: 0, y: 0, width: 0, height: 0 };

/** Whether a `<clipPath>`'s child adds to its silhouette: not `display: none`, nor hidden by a `visibility` it
 *  takes from the `<clipPath>` and its ancestors. */
function rendersInClip(c: Element): boolean {
  return ownValue(c, 'display') !== 'none' && !visibilityHides(styleAt(c));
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

/** Whether `raw` is a CSS-wide keyword that gives `clip-path`, which does not inherit, its initial `none`. */
function resetsToNone(raw: string): boolean {
  const word = raw.trim().toLowerCase();
  return word !== 'inherit' && CSS_WIDE_KEYWORDS.has(word);
}

/** `el`'s cascaded `clip-path`, an explicit `inherit` taking its parent's; null where none is set. */
function cascadedClipPath(el: Element): string | null {
  let at: Element | null = el;
  let raw = ownProp(el, 'clip-path');
  while (raw?.trim().toLowerCase() === 'inherit') {
    at = at?.parentElement ?? null;
    raw = at ? ownProp(at, 'clip-path') : null;
  }
  return raw;
}

/** The outline a `clip-path` attribute names, in the element's own user space
 *  — the space `ctm` maps into, which is also where its children's geometry
 *  lands. */
export function clipFor(
  el: Element,
  ctm: Matrix,
  clips: ClipTable,
  onWarn: (m: string) => void,
): Path | undefined {
  const raw = cascadedClipPath(el);
  if (raw == null || resetsToNone(raw)) return undefined;
  const ref = readProperty('clip-path', raw);
  if (ref === 'none') return undefined;
  if (!ref) {
    onWarn(`clip-path="${raw}" is not a url(#id) reference; the clip is dropped`);
    return undefined;
  }
  const path = clips.get(ref.id);
  if (!path) {
    onWarn(`clip-path references #${ref.id}, which no <clipPath> in the document defines`);
    return undefined;
  }
  return transformPath(path, ctm);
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
