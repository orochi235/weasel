import { isOwnComposite, readsBackdrop, type BlendFactors, type CompositeOp, type DrawCommand, type Effect } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';
import { warnLayersOnce } from './unknownOrderIds';

/** Full-screen passes over a layer's or a layer group's pixels, in order. A function is read on every frame with the
 *  view and size being drawn, for passes sized in CSS pixels (`dims.dpr`) or world units, or an animated one. */
export type LayerEffects = readonly Effect[] | ((view: View, dims: LayerDims) => readonly Effect[]);

/** `effects` as a frame draws them: `undefined` when there are none. A function that throws is told to `onError`, and
 *  gives none. */
export function effectsFor(
  owner: { effects?: LayerEffects }, view: View, dims: LayerDims, onError: (error: unknown) => void,
): readonly Effect[] | undefined {
  let list: readonly Effect[] | undefined;
  try {
    const effects = owner.effects;
    list = typeof effects === 'function' ? effects.call(owner, view, dims) : effects;
  } catch (error) {
    onError(error);
  }
  return list && list.length > 0 ? list : undefined;
}

/**
 * Several consecutive layers composited as one.
 *
 * A layer's own `effects` run over that layer alone, which is the wrong
 * picture whenever a pass reads neighboring pixels: `blur(A over B)` is not
 * `blur(A) over blur(B)`. A group draws its members into one buffer, runs one
 * chain over it, and composites the result back once.
 *
 * Membership is by `RenderLayer.id` — the same names `layerOrder` and
 * `layerVisibility` use, not the `layers` map's slot keys.
 *
 * Only *consecutive* members share a buffer. A group whose members are
 * separated in the render order is drawn as one bracket per run, with a
 * warning.
 *
 * This is a render-stack bracket, not a scene `GroupNode`.
 */
export interface LayerGroup {
  /** Names the group in warnings; not a layer id and never drawn. */
  id: string;
  /**
   * Member layer ids. Order here is ignored — the render order decides.
   *
   * A name claims that layer and every layer under it in the `:` namespace, so
   * `'scene'` covers the `scene:<layerId>` layers a scene with declared layers
   * draws as. The separator is required: `'scene'` does not reach `scenery`.
   * A name matching no layer being drawn is warned about.
   */
  layers: readonly string[];
  /** Passes over the group's combined pixels, in order. A function is re-read on
   *  every frame, so an animating radius costs no React render. */
  effects?: LayerEffects;
  /** Opacity applied to the group's composited result, not to each member. */
  alpha?: number;
  /** 4×5 color matrix (row-major, 20 numbers) applied to the composited
   *  result. See `GroupDrawCommand.colorMatrix`. */
  colorMatrix?: Float32Array | readonly number[];
  /** How the composited result joins the layers under it. Default
   *  `source-over`. See `GroupDrawCommand.composite`. */
  composite?: CompositeOp | BlendFactors;
}

/** Whether `name`, as a `LayerGroup` names a member, claims layer `id`: that
 *  layer itself, or any under it in the `:` namespace. */
export function layerNameClaims(name: string, id: string): boolean {
  return id === name || id.startsWith(`${name}:`);
}

/**
 * Layer id → the group that owns it. First claim wins across groups, with a
 * warning for the second; the same group naming a layer twice — `['scene',
 * 'scene:tiles']` — passes quietly.
 */
export function groupMembership(
  groups: readonly LayerGroup[] | undefined,
  layerIds: Iterable<string>,
): Map<string, LayerGroup> | null {
  if (!groups || groups.length === 0) return null;
  const stack = [...layerIds];
  const byLayer = new Map<string, LayerGroup>();
  for (const group of groups) {
    for (const name of group.layers) {
      let matched = false;
      for (const id of stack) {
        if (!layerNameClaims(name, id)) continue;
        matched = true;
        const claimed = byLayer.get(id);
        if (claimed === group) continue;
        if (claimed) {
          warnLayersOnce(
            `[weasel] layer "${id}" is claimed by layer groups "${claimed.id}" and ` +
            `"${group.id}"; it stays in "${claimed.id}".`,
          );
          continue;
        }
        byLayer.set(id, group);
      }
      if (!matched) {
        warnLayersOnce(
          `[weasel] layer group "${group.id}" names "${name}", which matches no layer ` +
          'being drawn, so it groups nothing. Check the id and its presence in layerOrder — a ' +
          'scene with declared layers draws as "scene:<layerId>", which "scene" covers.',
        );
      }
    }
  }
  return byLayer;
}

/**
 * Put one run of a group's commands under its shared compositing.
 *
 * No transform: every member already carries its own space wrap, so a second
 * one here would apply the view twice to world layers and once to screen ones.
 */
export function wrapGroup(
  group: LayerGroup,
  children: DrawCommand[],
  view: View,
  dims: LayerDims,
  /** Told when the `effects` thunk throws; the run then composites without effects. */
  onEffectsError: (error: unknown) => void,
): DrawCommand[] {
  const effects = effectsFor(group, view, dims, onEffectsError);
  const fades = group.alpha !== undefined && group.alpha < 1;
  const isolate = !effects && !isOwnComposite(group.composite)
    && (fades || group.colorMatrix !== undefined || readsBackdrop(children));
  if (!effects && !isolate && group.alpha === undefined && group.composite === undefined) return children;
  return [{
    kind: 'group',
    ...(effects ? { effects } : {}),
    ...(isolate ? { isolate: true } : {}),
    ...(group.alpha !== undefined ? { alpha: group.alpha } : {}),
    ...(group.colorMatrix !== undefined ? { colorMatrix: group.colorMatrix } : {}),
    ...(group.composite !== undefined ? { composite: group.composite } : {}),
    children,
  }];
}
