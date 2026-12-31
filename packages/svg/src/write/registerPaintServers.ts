import { isSolidPaint, type Paint } from '@weasel-js/paint';
import { holdsStill } from '../geometry/paintThroughMatrix';
import type { PaintServerRegistry } from '../paint/paintServers';
import type { SvgNode, SvgTextNode } from '../types';

export function registerPaintServers(nodes: readonly SvgNode[], registry: PaintServerRegistry): void {
  for (const n of nodes) {
    if (n.kind === 'group') {
      if (n.clip) registry.clipId(n.clip);
      if (n.fill?.kind === 'gradient' && !n.inherits?.fill) registry.register(n.fill.paint, n.fill.held);
      if (n.stroke?.paint.kind === 'gradient' && !n.inherits?.stroke) registry.register(n.stroke.paint.paint, n.stroke.paint.held);
      registerPaintServers(n.children, registry);
    } else if (n.kind === 'path') {
      if (n.fill.kind === 'gradient') registry.register(n.fill.paint, n.fill.held);
      if (n.stroke && n.stroke.paint.kind === 'gradient') registry.register(n.stroke.paint.paint, n.stroke.paint.held);
    } else if (n.kind === 'image') {
      registry.countImage(n.href);
    } else if (n.kind === 'text') {
      // This pre-pass is load-bearing: `<defs>` is emitted before the body, so
      // a paint first seen while writing an element would be referenced by an
      // id that no definition backs.
      registerTextPaint(n.fill?.paint, registry, n.held);
      registerTextPaint(n.stroke?.paint, registry, n.held);
      for (const run of n.runs ?? []) {
        registerTextPaint(run.fill?.paint, registry, n.held);
        registerTextPaint(run.stroke?.paint, registry, n.held);
      }
    }
  }
}

/** Register one text paint if it is a paint server rather than a color. */
function registerTextPaint(
  paint: Paint | null | undefined,
  registry: PaintServerRegistry, held: SvgTextNode['held'],
): void {
  if (paint && !isSolidPaint(paint)) registry.register(paint, held && holdsStill(paint) ? held : undefined);
}
