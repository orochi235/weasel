/**
 * A live path effect in the scene vocabulary. The effect is written as a group of the paths it shows, so any
 * reader sees what the canvas shows; on that group, `effect` holds the node's `data.pathEffect` through core's
 * snapshot codec, and `depends-on` its sources' element ids as a JSON list.
 */
import { parseSnapshot, pathEffectOf, stringifySnapshot, type PathEffect } from '@weasel-js/core';
import type { SceneMetaAttrs } from './sceneMeta';

/** A path effect as a file names it: the effect, and its sources by element id. */
export interface SvgEffectLink {
  effect: PathEffect;
  dependsOn: readonly string[];
}

const EFFECT_KINDS: ReadonlySet<string> = new Set<PathEffect['kind']>([
  'tween', 'bendAlong', 'repeatAlong', 'textAlong', 'roughen', 'zigzag', 'puckerBloat',
]);

/** The attributes of an effect's group. */
export function effectAttrs(link: SvgEffectLink): Record<string, string> {
  return { effect: stringifySnapshot(link.effect), 'depends-on': JSON.stringify(link.dependsOn) };
}

/** The effect a group's attributes name, or `null` where they name none or cannot be read: the group then
 *  opens as the paths it holds. */
export function effectOf(attrs: SceneMetaAttrs | undefined): SvgEffectLink | null {
  if (attrs?.effect === undefined || attrs['depends-on'] === undefined) return null;
  try {
    const effect = pathEffectOf({ data: { pathEffect: parseSnapshot(attrs.effect) } });
    const dependsOn: unknown = JSON.parse(attrs['depends-on']);
    if (
      !effect || !EFFECT_KINDS.has(effect.kind)
      || !Array.isArray(dependsOn) || !dependsOn.every((d) => typeof d === 'string')
    ) return null;
    return { effect, dependsOn: dependsOn as string[] };
  } catch {
    return null;
  }
}
