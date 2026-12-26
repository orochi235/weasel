/**
 * What a draft walk reads of the scene vocabulary: a leaf's generator, corners, frame, and name folded into
 * its data; a group's name, lock, and path effect; the page a page's group stands for; and, once every draft
 * is out, each effect's sources linked from element ids to draft ids.
 */
import type { SvgKitLeafData } from '../export/fromKit';
import type { MinSize } from '@weasel-js/core';
import { hasSceneRole, sceneMetaOf, type SceneMetaAttrs } from '../meta/sceneMeta';
import { pathWithCorners } from '../meta/sceneMetaCorners';
import { effectOf } from '../meta/sceneMetaEffect';
import { frameOf, minSizeOf, generatorOf, nodeMarksOf } from '../meta/sceneMetaNode';
import type { SvgGroupNode } from '../types';
import type { SvgDraftEffect, SvgSceneDraft } from './unpack';

/** `data` with what `attrs` add to a leaf: its corners on its path, a polygon's or star's generator, a text
 *  frame's edge and shadow, its smallest size, and its name. */
export function sceneLeafData(data: SvgKitLeafData, attrs: SceneMetaAttrs | undefined): SvgKitLeafData {
  if (!attrs) return data;
  const generator = data.path ? generatorOf(attrs) : undefined;
  const { label } = nodeMarksOf(attrs);
  return {
    ...data,
    ...(data.path ? { path: pathWithCorners(data.path, attrs) } : {}),
    ...(generator ? { generator } : {}),
    ...(data.text != null ? frameOf(attrs) : {}),
    ...minSizeOf(attrs),
    ...(label !== undefined ? { label } : {}),
  };
}

/** A group draft's name and smallest size (both in its data), lock, and effect, from `n`'s attributes. The effect's sources are
 *  still element ids: {@link linkEffectSources} makes them draft ids. */
export function sceneGroupFields(n: SvgGroupNode): { label?: string; locked?: true; minSize?: MinSize; effect?: SvgDraftEffect } {
  const attrs = sceneMetaOf(n);
  if (!attrs) return {};
  const link = effectOf(attrs);
  return { ...nodeMarksOf(attrs), ...minSizeOf(attrs), ...(link ? { effect: { effect: link.effect, sources: link.dependsOn } } : {}) };
}

/** The page id a page's group names, or `undefined` for any other group. */
export function scenePageOf(n: SvgGroupNode): string | undefined {
  return hasSceneRole(n, 'page') ? sceneMetaOf(n)!['page-id'] : undefined;
}

/** Whether `n` has an effect, so it is kept with nothing under it: an effect that shows nothing. */
export const holdsEffect = (n: SvgGroupNode): boolean => effectOf(sceneMetaOf(n)) !== null;

/** Each effect's sources as the ids of the drafts they name, a leaf or another effect's group, or `null` when the
 *  file holds a source as neither. */
export function linkEffectSources<TData>(drafts: readonly SvgSceneDraft<TData>[]): void {
  const draftOf = new Map<string, string>();
  for (const d of drafts) {
    const named = d.kind === 'mark' || d.effect !== undefined;
    if (named && d.source !== undefined && !draftOf.has(d.source)) draftOf.set(d.source, d.id);
  }
  for (const d of drafts) {
    if (d.kind !== 'group' || !d.effect?.sources) continue;
    const ids = d.effect.sources.map((s) => draftOf.get(s));
    d.effect = { effect: d.effect.effect, sources: ids.every((id) => id !== undefined) ? ids as string[] : null };
  }
}
