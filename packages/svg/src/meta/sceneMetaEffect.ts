/**
 * A live path effect in the scene vocabulary. The effect is written as a group of the paths it shows, so any
 * reader sees what the canvas shows; on that group, `effect` holds the node's `data.pathEffect` through core's
 * snapshot codec, and `depends-on` its sources' element ids as a JSON list.
 */
import {
  foundHiddenIn, parseSnapshot, pathEffectFault, pathEffectOf, stringifySnapshot, withFoundHidden, type PathEffect,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { SceneMetaAttrs } from './sceneMeta';

/** A path effect as a file names it: the effect, and its sources by element id. */
export interface SvgEffectLink {
  effect: PathEffect;
  dependsOn: readonly string[];
}

/** The attributes of an effect's group. The sources it found hidden are written as their positions in `depends-on`,
 *  since an open gives each source an id of its own; `pathEffectNode` names them again. */
export function effectAttrs(link: SvgEffectLink): Record<string, string> {
  const found = foundHiddenIn(link.effect, link.dependsOn as readonly NodeId[]);
  const effect = found.length === 0 ? withFoundHidden(link.effect, [])
    : { ...link.effect, foundHidden: found.map((id) => link.dependsOn.indexOf(id)) };
  return { effect: stringifySnapshot(effect), 'depends-on': JSON.stringify(link.dependsOn) };
}

/** The effect a group's attributes name, or `null` where they name none, cannot be read, or name more or fewer
 *  sources than its kind reads: the group then opens as the paths it holds. */
export function effectOf(attrs: SceneMetaAttrs | undefined): SvgEffectLink | null {
  if (attrs?.effect === undefined || attrs['depends-on'] === undefined) return null;
  try {
    const effect = pathEffectOf({ data: { pathEffect: parseSnapshot(attrs.effect) } });
    const dependsOn: unknown = JSON.parse(attrs['depends-on']);
    if (
      !effect
      || !Array.isArray(dependsOn) || !dependsOn.every((d) => typeof d === 'string')
      || pathEffectFault(effect, dependsOn.length) !== null
    ) return null;
    return { effect, dependsOn: dependsOn as string[] };
  } catch {
    return null;
  }
}
