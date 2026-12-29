/**
 * `editPathEffect`'s settings form: a section per kind of effect the
 * selection holds, the values they hold, and the params a change makes.
 */
import type { ActionDeps, ActionSettingsOf, ActionSettingsState } from '@weasel-js/routing';
import { mapPrefConditionPaths, type PrefGroup } from '@weasel-js/prefs-schema';
import { derivedDepOf, documentOf, pathEffectOf, readEffectSource, sourcesOf, type AnyNode, type NodeId, type PathEffect, type AnyScene } from '@weasel-js/core';
import { boundsOfPath, stationsAlongPath } from '@weasel-js/geom';
import { SettingsFields } from '../settingsFields';
import { effectSettingDefaults, PATH_EFFECT_PARAMS } from './effectForms';
import { effectSettings } from './params';
import type { EditPathEffectParams } from '../actionParamSchema';
import { getOwn } from '@weasel-js/registry';

type Kind = PathEffect['kind'];
const KINDS: readonly Kind[] = ['tween', 'bendAlong', 'repeatAlong', 'textAlong', 'roughen', 'zigzag', 'puckerBloat'];
const COUNT = {
  tween: 'tweens', bendAlong: 'bends', repeatAlong: 'repeats', textAlong: 'texts',
  roughen: 'roughens', zigzag: 'zigzags', puckerBloat: 'puckerBloats',
} as const satisfies Record<Kind, string>;
const COUNT_NAME: Record<Kind, string> = {
  tween: 'Selected tweens', bendAlong: 'Selected bends', repeatAlong: 'Selected repeats', textAlong: 'Selected texts',
  roughen: 'Selected roughens', zigzag: 'Selected zigzags', puckerBloat: 'Selected puckers and bloats',
};

/** Each field's value where an effect leaves it unset, so a form never shows
 *  a default the effect does not paint with. */
const DEFAULTS = Object.fromEntries(KINDS.map((kind) => [kind, effectSettingDefaults(kind)])) as Record<Kind, Record<string, unknown>>;

const hidden = (name: string) => ({ kind: 'number' as const, name, description: '', default: 0, hidden: true });

/** `kind`'s form as a section: shown while the selection holds one, its conditions reading its leaves under
 *  its key. */
function section(kind: Kind): PrefGroup {
  const form = PATH_EFFECT_PARAMS[kind];
  const children = Object.fromEntries(Object.entries(form.children).map(([key, leaf]) => [
    key,
    leaf.showIf ? { ...leaf, showIf: mapPrefConditionPaths(leaf.showIf, (path) => `${kind}.${path}`) } : leaf,
  ]));
  return { ...form, as: 'section', showIf: { path: COUNT[kind], above: 0 }, children } as PrefGroup;
}

/** The path-effect settings as a prefs schema. */
export const PATH_EFFECT_SETTINGS_SCHEMA: PrefGroup = {
  name: 'Path Effect',
  children: {
    ...Object.fromEntries(KINDS.map((kind) => [COUNT[kind], hidden(COUNT_NAME[kind])])),
    ...Object.fromEntries(KINDS.map((kind) => [kind, section(kind)])),
  },
};

/** How many copies a Repeat Along `node` that leaves its count unset under a spacing draws, which is as many as fit
 *  rather than the form's default; `undefined` where its sources cannot be read. */
function copiesDrawn(scene: AnyScene, node: AnyNode, effect: Extract<PathEffect, { kind: 'repeatAlong' }>): number | undefined {
  const [shape, path] = sourcesOf(node).map((id) => {
    const dep = derivedDepOf(documentOf(scene), id);
    return dep === undefined ? null : readEffectSource(dep);
  });
  if (shape?.world == null || path?.world == null) return undefined;
  return stationsAlongPath(path.world, effect, boundsOfPath(shape.world).width).length;
}

/** What the form shows for the selected path effects. */
export function readPathEffectSettings(deps: ActionDeps): ActionSettingsState {
  const scene = deps.scene as AnyScene | undefined;
  const fields = new SettingsFields();
  const counts = Object.fromEntries(Object.values(COUNT).map((name) => [name, 0])) as Record<(typeof COUNT)[Kind], number>;
  for (const id of deps.operands?.get() ?? []) {
    const node = scene?.get(id as NodeId);
    const effect = pathEffectOf(node);
    if (!effect) continue;
    counts[COUNT[effect.kind]]!++;
    for (const [field, fallback] of Object.entries(DEFAULTS[effect.kind])) {
      const value = effect.kind === 'tween' && field === 'spaceBy'
        ? (effect.spaceBy === 'distance' && (effect.distance ?? 0) > 0 ? 'distance' : 'count')
        : effect.kind === 'repeatAlong' && field === 'count' && effect.count === undefined && (effect.spacing ?? 0) > 0
          ? copiesDrawn(scene!, node!, effect) ?? fallback
          : getOwn(effect as unknown as Record<string, unknown>, field) ?? fallback;
      fields.add(`${effect.kind}.${field}`, value);
    }
  }
  return fields.state(counts);
}

/** A field's change as `editPathEffect` params, reaching only effects of the
 *  kind whose section it was made in; a value of the wrong type sets nothing. */
export function pathEffectSettingsParams(path: string, value: unknown): EditPathEffectParams | null {
  const [kind, field] = path.split('.') as [Kind, string | undefined];
  // The member naming `kind`, holding only that kind's settings.
  return field !== undefined && KINDS.includes(kind) ? { ...effectSettings(kind, { [field]: value }), kind } as EditPathEffectParams : null;
}

/** `editPathEffect`'s form. */
export const pathEffectSettingsForm: ActionSettingsOf<EditPathEffectParams> = {
  schema: PATH_EFFECT_SETTINGS_SCHEMA,
  read: readPathEffectSettings,
  params: pathEffectSettingsParams,
};
