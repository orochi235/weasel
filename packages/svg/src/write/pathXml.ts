import { escapeAttr } from '@weasel-js/registry';
import { RAD_TO_DEG, pathToD, type Path } from '@weasel-js/geom';
import { pathBounds } from '../geometry/pathBounds';
import { trimNumber } from '../geometry/transform';
import { metaAttrsXml, metaElementsXml } from '../meta/metaXml';
import { cornerAttrs } from '../meta/sceneMetaCorners';
import { WEASEL_NS_PREFIX } from '../paint/gradients';
import type { PaintServerRegistry } from '../paint/paintServers';
import { alignedPathCopyXml, drawsAlignedCopy } from '../stroke/alignedPathStroke';
import { cutStamp } from '../stroke/cutStamp';
import { midSitesPath, midsNeedOwnPath } from '../stroke/midMarks';
import { paintOnWhole } from '../stroke/openSubpathFill';
import { seatOutlineOptions } from '../stroke/seatCut';
import type { SeatedPathNode } from '../stroke/seatedHeads';
import {
  strokeGroupXml, strokeOutlineXml, outlinedStrokeAttrs, privateCarrierMarkers, privateMarkerAttrs,
  strokeMarksXml, strokeTrimAttr,
} from '../stroke/strokeOutlineSvg';
import { trimmedMidSourceOf, trimSourceOf } from '../stroke/trimmedStroke';
import type { SvgPaint, SvgStroke } from '../types';
import { drawsMidApart, drawsOutline, hasZeroWidth } from './pathForm';
import { paintAttrs, strokeAttrsFor, strokePaintAsFillAttrs, type Warn } from './strokeAttrs';

export function pathXml(
  node: SeatedPathNode, registry: PaintServerRegistry, namespaces: Record<string, string>, warn: Warn,
): string {
  const d = pathToD(node.path);
  const attrs: string[] = [`d="${d}"`];
  const trimSource = trimSourceOf(node);
  const midSource = trimmedMidSourceOf(node);
  const authored = trimSource?.path ?? node.seat?.authored ?? node.path;
  const corners = midsNeedOwnPath(authored, node.stroke) ? Object.entries(cornerAttrs(authored)) : [];
  if (node.seat || trimSource || corners.length) {
    if (node.seat || trimSource) attrs.push(`${WEASEL_NS_PREFIX}:d="${pathToD(authored)}"`);
    attrs.push(`${WEASEL_NS_PREFIX}:cut="${cutStamp(d)}"`);
    if (trimSource) {
      attrs.push(strokeTrimAttr(trimSource.trim));
      if (trimSource.dashOffset !== node.stroke?.dashOffset) {
        attrs.push(`${WEASEL_NS_PREFIX}:trim-dash-offset="${trimNumber(trimSource.dashOffset ?? 0)}"`);
      }
    }
    for (const [name, value] of corners) attrs.push(`${WEASEL_NS_PREFIX}:${name}="${escapeAttr(value)}"`);
    registry.usePrivateNamespace();
  }
  const fillAttrs = paintAttrs(node.fill, 'fill', registry);
  for (const a of fillAttrs) attrs.push(a);
  // Only when it diverges from SVG's default ('nonzero').
  if (node.path.kind === 'polygon' && node.path.fillRule === 'evenodd') {
    attrs.push(`fill-rule="evenodd"`);
  }
  const outlined = drawsOutline(node);
  const midApart = drawsMidApart(node);
  if (outlined || midApart) registry.usePrivateNamespace();
  const stroke = strokeOnPath(node, outlined || midApart);
  const strokeAttrs = stroke ? strokeAttrsFor(stroke, registry, warn, node.seat, outlined) : [];
  if (stroke) {
    const written = outlined ? outlinedStrokeAttrs(stroke, strokeAttrs)
      : hasZeroWidth(node) ? privateMarkerAttrs(strokeAttrs)
      : midApart ? privateCarrierMarkers(strokeAttrs) : strokeAttrs;
    for (const a of written) attrs.push(a);
  } else {
    attrs.push('stroke="none"');
  }
  const opacity = node.opacity != null && node.opacity !== 1 ? `opacity="${trimNumber(node.opacity)}"` : null;
  const transform = rotationAttr(node.rotation, node.seat?.authored ?? node.path);
  if (transform) attrs.push(transform);
  const headPaint = (p: SvgPaint, name: 'fill' | 'stroke'): string[] => paintAttrs(p, name, registry);
  const copied = outlined && drawsAlignedCopy(node.stroke);
  if (copied && node.stroke?.dash?.length) {
    warn('a dashed aligned pixel-width stroke is clipped to the path edge, and its dash phase is approximate');
  }
  if (outlined && !copied && node.stroke && typeof node.stroke.width === 'object') {
    warn(`a ${node.stroke.width.px}px stroke with per-vertex widths, a nib, a trim, or a marker, or a see-through one SVG would draw in parts, is written as its outline, whose width scales with the SVG`);
  }
  const evenOdd = node.path.kind === 'polygon' && node.path.fillRule === 'evenodd';
  const copy = () => alignedPathCopyXml(
    node.path, stroke!, strokeAttrsFor(stroke!, registry, () => {}), transform, evenOdd, registry.mintId('strokecut'),
  );
  const after = copied ? copy()
    : outlined ? strokeOutlineXml(
      midSource?.path ?? node.path, midSource ? { ...stroke!, trim: midSource.trim } : stroke!,
      strokePaintAsFillAttrs(stroke!, registry), transform, headPaint, seatOutlineOptions(node, stroke!),
    )
    : midApart ? midMarksXml(
      midSource?.path ?? authored, midSource ? { ...stroke!, trim: midSource.trim } : stroke!,
      strokeAttrs.filter((a) => !/^marker-(?:start|end)=/.test(a)), transform,
    ) + (stroke!.markerEnd === undefined ? '' : strokeMarksXml(
      node.path, strokeAttrs.filter((a) => !/^marker-(?:start|mid)=/.test(a)), transform,
    ))
    : '';
  if (!after && opacity) attrs.push(opacity);
  const metaAttrs = metaAttrsXml(node.meta, namespaces, warn);
  const metaEls = metaElementsXml(node.meta, namespaces, warn);
  const xml = metaEls
    ? `<path ${attrs.join(' ')}${metaAttrs}>${metaEls}</path>`
    : `<path ${attrs.join(' ')}${metaAttrs}/>`;
  if (!after) return xml;
  return opacity ? strokeGroupXml(opacity, xml + after) : xml + after;
}

function strokeOnPath(node: SeatedPathNode, drawnApart: boolean): SvgStroke | undefined {
  const stroke = node.stroke;
  if (stroke?.paint.kind !== 'gradient') return stroke;
  const bounds = pathBounds(node.path);
  if (!drawnApart && bounds.minX !== bounds.maxX && bounds.minY !== bounds.maxY) return stroke;
  const paint = paintOnWhole(stroke.paint, node.path);
  return paint === stroke.paint ? stroke : { ...stroke, paint };
}

/** The path drawing `stroke`'s mid markers alone on `path`, where the kit puts them: the line itself, or where
 *  its corners are cut, a path through the kit's sites (`midSitesPath`); none with no site. */
function midMarksXml(path: Path, stroke: SvgStroke, strokeAttrs: readonly string[], transform: string | null): string {
  const sites = (stroke.trim || midsNeedOwnPath(path, stroke)) ? midSitesPath(path, stroke) : path;
  return sites ? strokeMarksXml(sites, strokeAttrs, transform) : '';
}

/** `transform="rotate(...)"` about the center of `path`, or null. */
function rotationAttr(rotation: number | undefined, path: Path): string | null {
  if (rotation == null || rotation === 0) return null;
  const b = pathBounds(path);
  const cx = b.minX + (b.maxX - b.minX) / 2;
  const cy = b.minY + (b.maxY - b.minY) / 2;
  const deg = rotation * RAD_TO_DEG;
  return `transform="rotate(${trimNumber(deg)} ${trimNumber(cx)} ${trimNumber(cy)})"`;
}
