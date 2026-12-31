/** What an animated element reaches among the drafts of one import, and where each draft now lies in the scene. */
import type { NodeId } from '@weasel-js/routing';
import type { Affine } from '@weasel-js/geom';
import type { SvgSceneDraft } from '../unpack/unpack';
import { scaleBetween, type SvgClipScene } from './smilGeometry';

export interface DraftTree {
  /** The draft lowered from the element with id `source`. */
  bySource(source: string): SvgSceneDraft<unknown> | undefined;
  /** The outermost draft of the element with id `source`: the group that clips its own, where one does. */
  outermost(source: string): SvgSceneDraft<unknown> | undefined;
  /** The groups the animated `display` of element `source` shows and hides, each copy a `<use>` draws of it included. */
  shownBy(source: string): readonly string[];
  /** `top` and every draft under it, parents first, stopping below a draft `descend` refuses. */
  under(top: string, descend?: (d: SvgSceneDraft<unknown>) => boolean): SvgSceneDraft<unknown>[];
  /** How many drafts `id` sits under. */
  depthOf(id: string): number;
  /** The map from where draft `id` was drafted, the document's coordinates, to where its node now is:
   *  an import moves and scales an import's boxes alike, so the map is a uniform scale and a move. */
  frameOf(id: string): Affine | null;
  /** How much the import scaled its boxes, read from the first draft with a size: what a zero-size draft, whose
   *  own box cannot say, was scaled by. 1 where no draft has a size. */
  scale(): number;
}

export function createDraftTree(scene: SvgClipScene, drafts: readonly SvgSceneDraft<unknown>[]): DraftTree {
  const byId = new Map(drafts.map((d) => [d.id, d]));
  const sources = new Map<string, SvgSceneDraft<unknown>>();
  for (const d of drafts) if (d.source !== undefined && !sources.has(d.source)) sources.set(d.source, d);
  const clippers = new Map(drafts.flatMap((d) => (d.kind === 'group' && d.standsFor !== undefined ? [[d.standsFor, d] as const] : [])));
  const shown = new Map<string, string[]>();
  for (const d of drafts) if (d.kind === 'group' && d.shownBy !== undefined) (shown.get(d.shownBy) ?? shown.set(d.shownBy, []).get(d.shownBy)!).push(d.id);
  const children = new Map<string, SvgSceneDraft<unknown>[]>();
  const scale = (): number => {
    for (const d of drafts) {
      const to = scene.get(d.id as NodeId)?.pose;
      const s = to ? scaleBetween(d.pose, to) : null;
      if (s !== null) return s;
    }
    return 1;
  };
  for (const d of drafts) if (d.parentId !== null) (children.get(d.parentId) ?? children.set(d.parentId, []).get(d.parentId)!).push(d);
  return {
    bySource: (source) => sources.get(source),
    shownBy: (source) => shown.get(source) ?? [],
    outermost: (source) => clippers.get(source) ?? sources.get(source),
    under(top, descend = () => true) {
      const first = byId.get(top);
      if (!first) return [];
      const out = [first];
      for (let i = 0; i < out.length; i++) for (const c of children.get(out[i].id) ?? []) if (descend(c)) out.push(c);
      return out;
    },
    depthOf(id) {
      let depth = 0;
      for (let d = byId.get(id); d?.parentId != null; d = byId.get(d.parentId)) depth++;
      return depth;
    },
    frameOf(id) {
      const from = byId.get(id)?.pose;
      const to = scene.get(id as NodeId)?.pose;
      if (!from || !to) return null;
      const s = scaleBetween(from, to) ?? scale();
      return [s, 0, 0, s, to.x - from.x * s, to.y - from.y * s];
    },
    scale,
  };
}
