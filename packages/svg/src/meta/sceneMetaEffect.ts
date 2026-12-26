/**
 * A live path effect in the scene vocabulary. The effect is written as a group of the paths it shows, so any
 * reader sees what the canvas shows; on that group, `effect` holds the node's `data.pathEffect` through core's
 * snapshot codec, and `depends-on` its sources' element ids as a JSON list.
 */
import { isPathEffectKind, parseSnapshot, pathEffectOf, stringifySnapshot, type PathEffect } from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import type { SceneMetaAttrs } from './sceneMeta';

// Keyed by every kind, so a kind added to `PathEffect` fails to compile until it is listed here.
/** How many sources each kind reads, fewest and most: a tween's third is its spine. */
const SOURCE_COUNTS: Readonly<Record<PathEffect['kind'], readonly [number, number]>> = {
  roughen: [1, 1], zigzag: [1, 1], puckerBloat: [1, 1],
  bendAlong: [2, 2], repeatAlong: [2, 2], textAlong: [2, 2], tween: [2, 3],
};

/** Whether `effect` reads `n` sources. */
function readsSources(effect: PathEffect, n: number): boolean {
  const counts = getOwn(SOURCE_COUNTS, effect.kind);
  return counts !== undefined && n >= counts[0] && n <= counts[1];
}

/** A path effect as a file names it: the effect, and its sources by element id. */
export interface SvgEffectLink {
  effect: PathEffect;
  dependsOn: readonly string[];
}

/** The attributes of an effect's group. */
export function effectAttrs(link: SvgEffectLink): Record<string, string> {
  return { effect: stringifySnapshot(link.effect), 'depends-on': JSON.stringify(link.dependsOn) };
}

/** The effect a group's attributes name, or `null` where they name none, cannot be read, or name more or fewer
 *  sources than its kind reads: the group then opens as the paths it holds. */
export function effectOf(attrs: SceneMetaAttrs | undefined): SvgEffectLink | null {
  if (attrs?.effect === undefined || attrs['depends-on'] === undefined) return null;
  try {
    const effect = pathEffectOf({ data: { pathEffect: parseSnapshot(attrs.effect) } });
    const dependsOn: unknown = JSON.parse(attrs['depends-on']);
    if (
      !effect || !isPathEffectKind(effect.kind)
      || !Array.isArray(dependsOn) || !dependsOn.every((d) => typeof d === 'string')
      || !readsSources(effect, dependsOn.length)
    ) return null;
    return { effect, dependsOn: dependsOn as string[] };
  } catch {
    return null;
  }
}
