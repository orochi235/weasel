/**
 * The path-effect actions: make a live tween, bend, repeat, or text along a
 * path from the selection, or a live roughen, zigzag, or pucker and bloat of
 * each selected shape; change one's settings; and expand one into ordinary paths.
 */
import {
  type Action, type ActionDeps, ActionDisabledReason, type ActionParamsOf, BETWEEN_GESTURES, defineAction, type ImmediateInvoker,
} from '@weasel-js/routing';
import { maxOf, worldEditToStorage } from '@weasel-js/geom';
import { commitOps, derivedDepOf, documentOf, type NodeId, type Op, type PathEffect, pathEffectNode, pathEffectOf, pathEffectParts, resolvePartPaint, registeredPathEffects, sceneInheritedPaintOf, type AnyNode, slotOf, sourcesOf, pathOperationTags, type AnyScene } from '@weasel-js/core';
import { isTextData } from '@weasel-js/text';
import { newEffect, withEffectSettings } from './params';
import { hiddenOnItsOwn, hiddenOps } from './hiding';
import { readsAsSource } from './readable';
import { icon } from '../icons.gen';
import { pathEffectSettingsForm } from './settingsForm';
import { PATH_EFFECT_PARAMS } from './effectForms';
import type {} from '../actionParamSchema';
import { getOwn } from '@weasel-js/registry';
import { hiddenSourceDeleteOps } from '@weasel-js/editing';
import * as coreOps from '@weasel-js/core/ops';

/** The `group` every path-effect action is in, for an `<ActionBar>`. */
export const PATH_EFFECTS_GROUP = 'pathEffects';

/** The selected leaves, in the order they were selected, when there are at
 *  least `min`. `null` too in a scene whose registry holds no path effects,
 *  which could not save one. */
function selectedLeaves(deps: ActionDeps | undefined, min = 2): AnyNode[] | null {
  const scene = deps?.scene as AnyScene | undefined;
  if (!scene || registeredPathEffects(scene.registry) === null) return null;
  const leaves = (deps?.operands?.get() ?? [])
    .map((id) => scene.get(id as NodeId))
    .filter((n): n is AnyNode => n !== undefined && n.kind === 'mark');
  return leaves.length >= min ? leaves : null;
}

/** The selected nodes holding a path effect, of `kind` where given. */
export function selectedEffects(deps: ActionDeps | undefined, ids?: readonly string[], kind?: unknown): AnyNode[] {
  const scene = deps?.scene as AnyScene | undefined;
  if (!scene) return [];
  return (ids ?? deps?.operands?.get() ?? [])
    .map((id) => scene.get(id as NodeId))
    .filter((n): n is AnyNode => {
      const effect = n === undefined ? null : pathEffectOf(n);
      return effect !== null && (kind === undefined || effect.kind === kind);
    });
}

/** The effects {@link selectedEffects} finds, or why an action writing them cannot: there are none, or one is locked. */
function writableEffects(deps: ActionDeps | undefined, ids?: readonly string[], kind?: unknown): AnyNode[] | ActionDisabledReason {
  const effects = selectedEffects(deps, ids, kind);
  if (effects.length === 0) return ActionDisabledReason.SelectionRequired;
  return effects.some((n) => deps!.scene!.isLocked(n.id)) ? ActionDisabledReason.Locked : effects;
}

/** The id of an action making a path effect: its kind's. */
type CreateId = PathEffect['kind'];

interface CreateSpec<Id extends CreateId = CreateId> {
  id: Id;
  label: string;
  icon: Action['icon'];
  kind: PathEffect['kind'];
  key: string;
  code: string;
  /** Where the new node goes: between its two sources, or over both. */
  between: boolean;
  /** Take a third selected leaf as a source too. */
  third?: boolean;
  /** Make one effect of each selected leaf, its only source, rather than one
   *  effect of the first two. */
  each?: boolean;
  /** The selected leaves as sources, in order, or `null` where they cannot
   *  be; in selection order when absent. */
  order?(leaves: readonly AnyNode[]): AnyNode[] | null;
}

/** The sources of each effect `spec` makes from the selection, or `null` when it can make none: a source with no
 *  outline to read would leave its effect showing nothing. */
function sourcesFor(spec: CreateSpec, deps: ActionDeps | undefined): AnyNode[][] | null {
  const leaves = selectedLeaves(deps, spec.each ? 1 : 2);
  const ordered = leaves && spec.order ? spec.order(leaves) : leaves;
  if (!ordered) return null;
  const groups = spec.each ? ordered.map((n) => [n]) : [ordered.slice(0, spec.third ? 3 : 2)];
  const readable = groups.filter((group) => group.every((n) => readsAsSource(deps!.scene as AnyScene, n.id)));
  return readable.length > 0 ? readable : null;
}

function createEffectAction<const Id extends CreateId>(spec: CreateSpec<Id>) {
  return defineAction<Id, ActionParamsOf<Id>>({
    id: spec.id,
    label: spec.label,
    icon: spec.icon,
    tags: pathOperationTags('command'),
    group: PATH_EFFECTS_GROUP,
    params: PATH_EFFECT_PARAMS[spec.kind],
    // Alt+Shift, which no major browser takes for these letters (see
    // `BROWSER_RESERVED_CHORDS`); `code` too, since with Alt held on a Mac the
    // key reads as another glyph.
    defaultBinding: [{ spec: { kind: 'key', key: spec.key, code: spec.code, mods: { alt: true, shift: true }, phase: BETWEEN_GESTURES }, opts: { id: `${spec.id}.key` } }],
    eligible: { capability: 'shape.create' },
    requires: ['operands', 'scene', 'applyOps'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const scene = deps.scene as AnyScene | undefined;
        const found = sourcesFor(spec, deps);
        if (!scene || !found) return;
        const derivations = registeredPathEffects(scene.registry)!;
        // Top slot first, so an insert cannot shift a later one's index.
        const groups = found.sort(([x], [y]) => slotOf(scene, y!.id) - slotOf(scene, x!.id));
        const settled = newEffect(spec.kind, params);
        const ops: Op[] = [];
        const made: NodeId[] = [];
        for (const group of groups) {
          const [first, second = first] = group as [AnyNode, AnyNode?];
          const sources = group.map((n) => n.id);
          const foundHidden = settled.hideSources === true ? sources.flatMap((id, at) => (hiddenOnItsOwn(scene, id) ? [at] : [])) : [];
          const effect = foundHidden.length > 0 ? { ...settled, foundHidden } : settled;
          const sameParent = first.parent === second.parent;
          const slots = [slotOf(scene, first.id), slotOf(scene, second.id)];
          // Inserting at the upper source's slot puts the steps just under it.
          const index = !sameParent ? -1 : spec.between ? maxOf(slots) : maxOf(slots) + 1;
          const node = {
            ...pathEffectNode(effect, sources, first.layer, derivations),
            id: scene.mintId(),
            parent: sameParent ? first.parent : null,
          } as unknown as AnyNode;
          // Hiding a source after the insert, so undo shows it before the effect goes.
          const hide = effect.hideSources === true ? sources.flatMap((id) => hiddenOps(scene, id, true, spec.label)) : [];
          ops.push(coreOps.insertNode(node, index, spec.label), ...hide);
          made.push(node.id);
        }
        commitOps(deps, ops, spec.label, { select: made });
      },
    },
    enabled: (deps) => {
      const scene = deps?.scene as AnyScene | undefined;
      if (scene && registeredPathEffects(scene.registry) === null) return ActionDisabledReason.NotApplicable;
      if (sourcesFor(spec, deps)) return true;
      return selectedLeaves(deps, spec.each ? 1 : 2) ? ActionDisabledReason.NotApplicable : ActionDisabledReason.SelectionRequired;
    },
  });
}

/**
 * Steps between the first two selected shapes, in the order they were
 * selected: `params.steps` of them, each shape, fill, stroke and turn
 * interpolated, laid along a third selected path where there is one. The
 * tween is live — editing a source moves its steps — and goes just under the
 * upper of the first two. Its other params are `TweenEffect`'s.
 */
export const tweenAction = createEffectAction({
  id: 'tween', label: 'Tween', icon: icon('tween'), kind: 'tween', key: 'b', code: 'KeyB', between: true, third: true,
});

/**
 * The first selected shape bent along the second, live: editing the spine
 * re-bends it. Params are `BendAlongEffect`'s.
 */
export const bendAlongAction = createEffectAction({
  id: 'bendAlong', label: 'Bend Along Path', icon: icon('bendAlong'), kind: 'bendAlong', key: 'w', code: 'KeyW', between: false,
});

/**
 * Copies of the first selected shape along the second, live. Params are
 * `RepeatAlongEffect`'s.
 */
export const repeatAlongAction = createEffectAction({
  id: 'repeatAlong', label: 'Repeat Along Path', icon: icon('repeatAlong'), kind: 'repeatAlong', key: 'r', code: 'KeyR', between: false,
});

/**
 * Each selected shape roughened, live: every point of its outline moved at
 * random, after `detail` points are added to each segment. The effect goes
 * just over its shape and hides it. Params are `RoughenEffect`'s.
 */
export const roughenAction = createEffectAction({
  id: 'roughen', label: 'Roughen', icon: icon('roughen'), kind: 'roughen', key: 'g', code: 'KeyG', between: false, each: true,
});

/**
 * Each selected shape zigzagged, live: `ridges` points added to each segment
 * and every point pushed alternately to either side of the outline. The
 * effect goes just over its shape and hides it. Params are `ZigzagEffect`'s.
 */
export const zigzagAction = createEffectAction({
  id: 'zigzag', label: 'Zigzag', icon: icon('zigzag'), kind: 'zigzag', key: 'z', code: 'KeyZ', between: false, each: true,
});

/**
 * Each selected shape puckered or bloated, live, about the middle of its
 * bounds. The effect goes just over its shape and hides it. Params are
 * `PuckerBloatEffect`'s.
 */
export const puckerBloatAction = createEffectAction({
  id: 'puckerBloat', label: 'Pucker & Bloat', icon: icon('puckerBloat'), kind: 'puckerBloat', key: 'k', code: 'KeyK', between: false, each: true,
});

/** Two leaves, the text one first. */
function textThenPath(leaves: readonly AnyNode[]): AnyNode[] | null {
  if (leaves.length !== 2) return null;
  const [a, b] = leaves as [AnyNode, AnyNode];
  if (isTextData(a.data) === isTextData(b.data)) return null;
  return isTextData(a.data) ? [a, b] : [b, a];
}

/**
 * A selected text laid along the other selected shape's outline, live: editing
 * either re-lays it. Takes exactly one text and one shape that is not, in
 * either order, goes just over the upper of the two, and hides both while it
 * shows them. Params are `TextAlongEffect`'s.
 */
export const textAlongAction = createEffectAction({
  id: 'textAlong', label: 'Text Along Path', icon: icon('textAlong'), kind: 'textAlong', key: 'x', code: 'KeyX', between: false,
  order: textThenPath,
});

const EDIT_LABEL = 'Edit Path Effect';

/**
 * Change the settings of path effects: `params.ids` when given, else the
 * selected ones, and of those only the `params.kind` ones when given. Every
 * other param is a setting, laid over each effect's own, and one that would
 * change nothing commits nothing. Its settings form shows what the selection
 * holds. Disabled while any of those effects is locked. Consecutive edits
 * of one effect coalesce, so a slider dragged through many values is one
 * undo step where the scene coalesces.
 */
export const editPathEffectAction = defineAction({
  id: 'editPathEffect',
  label: EDIT_LABEL,
  icon: icon('core:tune'),
  requires: ['operands', 'scene', 'applyOps'],
  settings: pathEffectSettingsForm,
  enabled: (deps, _at, _carried, p) => {
    const effects = writableEffects(deps, p?.ids, p?.kind);
    return typeof effects === 'string' ? effects : true;
  },
  invoker: {
    timing: 'immediate',
    run: (deps, p) => {
      const effects = writableEffects(deps, p?.ids, p?.kind);
      if (typeof effects === 'string') return;
      const ops: Op[] = [];
      for (const node of effects) {
        const effect = pathEffectOf(node)!;
        const next = withEffectSettings(effect, p);
        if (sameEffect(effect, next)) continue;
        ops.push(coreOps.setData({
          id: node.id,
          from: node.data,
          to: { ...(node.data as object), pathEffect: next },
          label: EDIT_LABEL,
          coalesceKey: `${EDIT_LABEL}:${node.id}`,
        }));
      }
      commitOps(deps, ops, EDIT_LABEL);
    },
  },
});

function sameEffect(a: PathEffect, b: PathEffect): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (getOwn(a as unknown as Record<string, unknown>, k) !== getOwn(b as unknown as Record<string, unknown>, k)) return false;
  }
  return true;
}

const EXPAND_LABEL = 'Expand to Paths';

type EffectParts = NonNullable<ReturnType<typeof pathEffectParts>>;

/** The selected effects that show something, each with its parts: expanding one that shows nothing would delete it, and
 *  the sources it hid, for no paths in their place. */
function shownEffects(deps: ActionDeps | undefined): { node: AnyNode; parts: EffectParts }[] {
  const scene = deps?.scene as AnyScene | undefined;
  return selectedEffects(deps).flatMap((node) => {
    const parts = pathEffectParts(node, sourcesOf(node).map((id) => derivedDepOf(documentOf(scene!), id, node)));
    return parts && parts.length > 0 ? [{ node, parts }] : [];
  });
}

/** `parts`, what path effect `node` shows, as new nodes in its paint under its parent. */
function expandedCopies(scene: AnyScene, node: AnyNode, parts: EffectParts): AnyNode[] {
  const inherited = sceneInheritedPaintOf(scene)(node);
  return parts.map((part) => {
    const { pose, path } = worldEditToStorage({ x: 0, y: 0, width: 0, height: 0 }, part.path);
    const { fill, stroke } = resolvePartPaint(part, node.data as Parameters<typeof resolvePartPaint>[1], inherited);
    const data = { path, ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}) };
    return { id: scene.mintId(), kind: 'mark', layer: node.layer, parent: node.parent, pose, data } as AnyNode;
  });
}

/**
 * The ops replacing each of `effects`, top slot first, with the paths it shows. A delete takes the effects that
 * derive from the deleted one along with it, so an effect an earlier delete took gets no delete of its own, and each
 * insert's slot counts out the siblings below it already taken.
 */
function expandOps(scene: AnyScene, effects: readonly { node: AnyNode; parts: EffectParts; at: number }[]): { ops: Op[]; made: string[] } {
  const ops: Op[] = [];
  const made: string[] = [];
  const taken = new Set<string>();
  for (const { node, parts, at } of effects) {
    const copies = expandedCopies(scene, node, parts);
    if (!taken.has(node.id)) {
      ops.push(coreOps.deleteNode(scene, node, EXPAND_LABEL));
      for (const id of scene.removalClosure([node.id as NodeId])) taken.add(id);
    }
    const siblings = node.parent == null ? scene.roots : scene.childrenOf(node.parent as NodeId);
    const slot = at < 0 ? at : at - siblings.slice(0, at).filter((id) => taken.has(id)).length;
    copies.forEach((copy, k) => {
      ops.push(coreOps.insertNode(copy, slot < 0 ? slot : slot + k, EXPAND_LABEL));
      made.push(copy.id);
    });
  }
  return { ops, made };
}

/**
 * Turn each selected path effect into the ordinary paths it shows, in its
 * slot and in its paint, and select them. Its sources stay, and the paths no
 * longer follow them — except the sources an effect hid, which go with it
 * unless another effect still reads them. An effect that shows nothing is left
 * as it is.
 */
export const expandPathEffectAction: Action & { requires: string[] } = {
  id: 'expandPathEffect',
  label: EXPAND_LABEL,
  icon: icon('expand'),
  group: PATH_EFFECTS_GROUP,
  defaultBinding: [{ spec: { kind: 'key', key: 'e', code: 'KeyE', mods: { alt: true, shift: true }, phase: BETWEEN_GESTURES }, opts: { id: 'expandPathEffect.key' } }],
  eligible: { capability: 'shape.create' },
  requires: ['operands', 'scene', 'applyOps'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const scene = deps.scene as AnyScene | undefined;
      if (!scene) return;
      // Top slot first, so a delete cannot shift a later one's index.
      const effects = shownEffects(deps)
        .map((effect) => ({ ...effect, at: slotOf(scene, effect.node.id) }))
        .sort((x, y) => y.at - x.at);
      const { ops, made } = expandOps(scene, effects);
      if (ops.length === 0) return;
      // Last, so each delete finds its source's slot after the expansion.
      ops.push(...hiddenSourceDeleteOps(scene, effects.map((e) => e.node.id), EXPAND_LABEL));
      commitOps(deps, ops, EXPAND_LABEL, { select: made });
    },
  } satisfies ImmediateInvoker,
  enabled: (deps) => {
    if (selectedEffects(deps).length === 0) return ActionDisabledReason.SelectionRequired;
    return shownEffects(deps).length > 0 ? true : ActionDisabledReason.NotApplicable;
  },
};
