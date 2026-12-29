/** The value a CSS animation's import gives a `fill` or a `stroke` for the element's own paint, as a document writes it. */
import type { Clip } from '@weasel-js/animator';
import type { SvgNode } from '../types';

interface Unpainted { fill: boolean; stroke: boolean }

/** The nodes under `nodes` whose effective `fill` or `stroke` is `none`, as `<id>.<property>`. */
function unpaintedIn(nodes: readonly SvgNode[], out = new Set<string>(), above: Unpainted = { fill: false, stroke: true }): Set<string> {
  for (const n of nodes) {
    if (n.kind === 'image') continue;
    const ownFill = n.kind === 'text' ? n.fill === null : n.fill?.kind === 'none';
    const ownStroke = !n.stroke || (n.kind !== 'text' && n.stroke.paint.kind === 'none');
    const fill = n.inherits?.fill || (n.kind === 'group' && !n.fill) ? above.fill : ownFill;
    const stroke = n.inherits?.stroke || (n.kind === 'group' && !n.stroke) ? above.stroke : ownStroke;
    if (n.kind === 'group') unpaintedIn(n.children, out, { fill, stroke });
    if (n.id === undefined) continue;
    if (fill) out.add(`${n.id}.fill`);
    if (stroke) out.add(`${n.id}.stroke`);
  }
  return out;
}

/** `clip` with each empty list a `fill` or a `stroke` track holds written `none`, where that is the paint its node has. One
 *  over a paint server has no form a track can write. */
export function withOwnPaints(nodes: readonly SvgNode[], clip: Clip): Clip {
  const unpainted = unpaintedIn(nodes);
  const isOwn = (value: unknown): boolean => Array.isArray(value) && value.length === 0;
  return {
    ...clip,
    tracks: clip.tracks.map((t) => (t.kind === 'sampled' && t.target !== undefined && unpainted.has(t.target) && t.keys.some((k) => isOwn(k.value))
      ? { ...t, keys: t.keys.map((k) => (isOwn(k.value) ? { ...k, value: 'none' } : k)) } : t)),
  };
}
