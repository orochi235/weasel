import {
  addOnPages,
  booleanGroupFields,
  localizeWorldPoses,
  pathEffectNode,
  registeredPathEffects,
  type AddNodeSpec,
  type NodeId,
  type PathEffectDerivations,
  type PoseComposition,
  type Scene,
  type SceneRegistry,
} from '@weasel-js/core';
import { getOwn } from '@weasel-js/registry';
import type { SvgDraftPose } from './draftPose';
import type { SvgKitLeafData } from '../export/fromKit';
import type { SvgSceneDraft } from './unpack';

/** Options for {@link svgDraftSpecs}. */
export interface SvgDraftSpecsOptions<TLayer extends string> {
  /** The layer every node goes on. */
  layer: TLayer;
  /** The scene's pose composition (`scene.composition`), which stores each pose in its container's frame. */
  composition: PoseComposition<SvgDraftPose>;
  /** The derivations a path effect is made live with: the scene's, `registeredPathEffects(scene.registry)`.
   *  Without them every effect opens as the paths it was written as. */
  pathEffects?: PathEffectDerivations | null;
  /** The scene's registry (`scene.registry`), which a container's layout, and a pose taken from its children, are found in
   *  by the key the document names. Without it neither is. */
  registry?: Pick<SceneRegistry<SvgDraftPose>, 'layout' | 'derivePose'>;
  /** Hears each key the document names and `registry` does not have. */
  onWarn?: (message: string) => void;
}

/** A node spec {@link svgDraftSpecs} returns, ready for `scene.add` or `ops.insert`. */
export type SvgDraftSpec<TData, TLayer extends string> = AddNodeSpec<TData | SvgKitLeafData, TLayer, SvgDraftPose>;

/**
 * `svgNodesToKitDrafts`'s drafts as the node specs a scene adds, parent before child: each
 * pose made local to the frame it is stored in, a boolean draft given `booleanGroupFields()` and
 * its operation as `data.boolean`, and `clip` and `hidden` carried over. Hand each to
 * `scene.add` or `ops.insert` (`@weasel-js/core/ops`), in order.
 *
 * A group written for a live path effect opens as that effect, over the nodes it names, where
 * `pathEffects` can derive it and each source will be a node: a leaf no live effect leaves out, or an
 * effect opened live earlier in the drafts. The paths it was written as are left out. A source under
 * an effect group later in the drafts, not yet decided, counts as unavailable, as does one under an
 * effect that opened live. Otherwise it opens as a group of those paths, and as nothing when it holds
 * none. No spec names a node that is not among the specs.
 * `pickable`, `units`, and `lod` are carried over as they are.
 * A draft's name stays in its data as `label`. A draft's `locked` and `page` need the scene:
 * {@link addSvgDrafts} applies them, and locks the nodes whose drafts were locked.
 */
export function svgDraftSpecs<TData, TLayer extends string>(
  drafts: readonly SvgSceneDraft<TData>[],
  opts: SvgDraftSpecsOptions<TLayer>,
): SvgDraftSpec<TData, TLayer>[] {
  const live = liveEffectsOf(drafts, opts.pathEffects);
  const parents = new Set(drafts.map((d) => d.parentId));
  const skipped = new Set<string>();
  const specs: SvgDraftSpec<TData, TLayer>[] = [];
  for (const d of drafts) {
    if (d.parentId !== null && skipped.has(d.parentId)) {
      skipped.add(d.id);
      continue;
    }
    const at = {
      id: d.id as NodeId,
      parent: d.parentId as NodeId | null,
      ...(d.hidden ? { hidden: true } : {}),
      ...statedOf(d, opts),
    };
    if (d.kind === 'group' && d.effect) {
      const sources = d.effect.sources;
      if (opts.pathEffects && sources && live.has(d.id)) {
        skipped.add(d.id);
        const node = pathEffectNode(d.effect.effect, sources as NodeId[], opts.layer, opts.pathEffects);
        const label = d.data.label === undefined ? {} : { label: d.data.label };
        specs.push({ ...node, ...at, data: { ...node.data, ...label } } as unknown as SvgDraftSpec<TData, TLayer>);
        continue;
      }
      if (!parents.has(d.id)) {
        skipped.add(d.id);
        continue;
      }
    }
    const base = { ...at, layer: opts.layer, pose: d.pose, ...(d.clip ? { clip: d.clip } : {}) };
    if (d.kind === 'group') {
      specs.push({ ...base, kind: 'group', data: d.data });
    } else if (!d.boolean) {
      specs.push({ ...base, kind: 'mark', data: d.data });
    } else {
      // A boolean group derives its path from its operands, so the path the file drew is dropped.
      const { path: _path, ...rest } = d.data as Record<string, unknown>;
      specs.push({ ...base, ...booleanGroupFields<SvgDraftPose>(), data: { ...rest, boolean: d.boolean } as TData });
    }
  }
  // Localized after the boolean fields are on: a boolean group is an envelope, not its operands' frame.
  return localizeWorldPoses(specs, opts.composition);
}

/**
 * The effect groups of `drafts` that open live, decided in draft order: one whose every source will be a
 * node. A leaf is one where each effect group around it has been decided and fell back; an effect group is
 * one where it opened live earlier and no effect around it did. Anything else, a group or a missing id,
 * is none.
 */
function liveEffectsOf(drafts: readonly SvgSceneDraft<unknown>[], pathEffects: PathEffectDerivations | null | undefined): Set<string> {
  const live = new Set<string>();
  if (!pathEffects) return live;
  const byId = new Map(drafts.map((d) => [d.id, d]));
  /** Whether live (`true`) or fallen back (`false`), by effect group, once decided. */
  const decided = new Map<string, boolean>();
  const effectsAround = (d: SvgSceneDraft<unknown>): string[] => {
    const out: string[] = [];
    const seen = new Set<string>([d.id]);
    for (let at = d.parentId === null ? undefined : byId.get(d.parentId); at && !seen.has(at.id); at = at.parentId === null ? undefined : byId.get(at.parentId)) {
      seen.add(at.id);
      if (at.kind === 'group' && at.effect) out.push(at.id);
    }
    return out;
  };
  const fellBack = (id: string): boolean => decided.get(id) === false;
  const willBe = (id: string): boolean => {
    const src = byId.get(id);
    if (!src) return false;
    const around = effectsAround(src);
    if (src.kind === 'mark') return around.every(fellBack);
    return src.effect !== undefined && live.has(src.id) && around.every(fellBack);
  };
  for (const d of drafts) {
    if (d.kind !== 'group' || !d.effect) continue;
    const opens = effectsAround(d).every(fellBack) && (d.effect.sources?.every(willBe) ?? false);
    decided.set(d.id, opens);
    if (opens) live.add(d.id);
  }
  return live;
}

/** The fields of `d`'s node that the document states, those it names by a key looked up. */
function statedOf(d: SvgSceneDraft<unknown>, { registry, onWarn }: Pick<SvgDraftSpecsOptions<string>, 'registry' | 'onWarn'>) {
  const layout = d.layout === undefined ? undefined : getOwn(registry?.layout ?? {}, d.layout);
  const derivePose = d.derivePose === undefined ? undefined : getOwn(registry?.derivePose ?? {}, d.derivePose);
  if (d.layout !== undefined && !layout) onWarn?.(`the layout "${d.layout}" is not in this scene's registry; its container opens without one`);
  if (d.derivePose !== undefined && !derivePose) onWarn?.(`"${d.derivePose}" is not in this scene's registry; the group it names it for keeps the box it was saved with`);
  return {
    ...(d.pickable === false ? { pickable: false } : {}), ...(d.units ? { units: d.units } : {}), ...(d.lod ? { lod: d.lod } : {}),
    ...(layout ? { layout } : {}), ...(derivePose ? { dependsOn: 'children' as const, derivePose } : {}),
  };
}

/** Options for {@link addSvgDrafts}. */
export interface AddSvgDraftsOptions<TLayer extends string> {
  /** The layer every node goes on. */
  layer: TLayer;
  /** Put each root on the page the document wrote it in, where the scene has that page. Without, or where
   *  the document names none, each root goes on the page holding it. */
  pages?: boolean;
  /** Hears what the document names and the scene has nothing for: a container's layout it registers no such key for. */
  onWarn?: (message: string) => void;
}

/**
 * Add `svgNodesToKitDrafts`'s drafts to `scene`, through {@link svgDraftSpecs} with the path effects the
 * scene registers, each root placed on its page as `addOnPages` places it, and lock each node the document
 * wrote locked, once everything under it is in. The drafts' ids are the nodes' ids, so mint them with
 * `scene.mintId()`. Call inside the caller's batch. Returns the ids added, in order.
 */
export function addSvgDrafts<TData, TLayer extends string>(
  scene: Scene<TData | SvgKitLeafData, TLayer, SvgDraftPose>,
  drafts: readonly SvgSceneDraft<TData>[],
  opts: AddSvgDraftsOptions<TLayer>,
): NodeId[] {
  const specs = svgDraftSpecs(drafts, {
    layer: opts.layer, composition: scene.composition, pathEffects: registeredPathEffects(scene.registry),
    registry: scene.registry, ...(opts.onWarn ? { onWarn: opts.onWarn } : {}),
  });
  const pageOf = new Map(opts.pages ? drafts.flatMap((d) => (d.page === undefined ? [] : [[d.id, d.page] as const])) : []);
  const ids = addOnPages(scene, specs, { pageOf: (id) => pageOf.get(id) });
  for (const id of lockedSpecIds(drafts, specs)) scene.setLocked(id, true);
  return ids;
}

/** The ids of `specs` whose drafts the document wrote locked, which are locked once every spec is in. */
export function lockedSpecIds(drafts: readonly SvgSceneDraft<unknown>[], specs: readonly { id?: NodeId }[]): NodeId[] {
  const made = new Set<string | undefined>(specs.map((s) => s.id));
  return drafts.filter((d) => d.locked && made.has(d.id)).map((d) => d.id as NodeId);
}
