/** The value a CSS animation's import gives a `fill` or a `stroke` for the element's own paint, as a document writes it. */
import type { Clip } from '@weasel-js/animator';
import type { SvgNode } from '../types';

/** The nodes under `nodes` whose own `fill` or `stroke` is `none`, as `<id>.<property>`. */
function unpaintedIn(nodes: readonly SvgNode[], out = new Set<string>()): Set<string> {
  for (const n of nodes) {
    if (n.kind === 'group') unpaintedIn(n.children, out);
    if (n.id === undefined || n.kind === 'image') continue;
    // Text holds the kit's own paints, where null is a fill of none.
    if (n.kind === 'text' ? n.fill === null : n.fill?.kind === 'none') out.add(`${n.id}.fill`);
    // A group with no stroke states none, and takes what is around it.
    if (!n.stroke ? n.kind !== 'group' : n.kind !== 'text' && n.stroke.paint.kind === 'none') out.add(`${n.id}.stroke`);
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
