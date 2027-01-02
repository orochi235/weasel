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
import { settleDrafts, type SettledDrafts } from './draftSettle';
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
 * effect that opened live. Otherwise it opens as a group of those paths, and as nothing when none of them
 * is left, along with a group that held only such effects. No spec names a node that is not among the specs.
 * `pickable`, `scrollWithParent`, `units`, and `lod` are carried over as they are.
 * A draft's name stays in its data as `label`, and its smallest size as `minSize`, a live effect's included. A draft's `locked` and `page` need the scene:
 * {@link addSvgDrafts} applies them, and locks the nodes whose drafts were locked.
 */
export function svgDraftSpecs<TData, TLayer extends string>(
  drafts: readonly SvgSceneDraft<TData>[],
  opts: SvgDraftSpecsOptions<TLayer>,
): SvgDraftSpec<TData, TLayer>[] {
  return specsOfSettled(settleDrafts(drafts, opts.pathEffects), opts);
}

/** {@link svgDraftSpecs} of drafts already settled with `opts.pathEffects`. */
export function specsOfSettled<TData, TLayer extends string>(
  { drafts, live }: SettledDrafts<TData>, opts: SvgDraftSpecsOptions<TLayer>,
): SvgDraftSpec<TData, TLayer>[] {
  const specs: SvgDraftSpec<TData, TLayer>[] = [];
  for (const d of drafts) {
    const at = {
      id: d.id as NodeId,
      parent: d.parentId as NodeId | null,
      ...(d.hidden ? { hidden: true } : {}),
      ...statedOf(d, opts),
    };
    if (d.kind === 'group' && d.effect?.sources && opts.pathEffects && live.has(d.id)) {
      const node = pathEffectNode(d.effect.effect, d.effect.sources as NodeId[], opts.layer, opts.pathEffects);
      const { label, minSize } = d.data;
      const own = { ...(label === undefined ? {} : { label }), ...(minSize ? { minSize } : {}) };
      specs.push({ ...node, ...at, data: { ...node.data, ...own } } as unknown as SvgDraftSpec<TData, TLayer>);
      continue;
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

/** The fields of `d`'s node that the document states, those it names by a key looked up. */
function statedOf(d: SvgSceneDraft<unknown>, { registry, onWarn }: Pick<SvgDraftSpecsOptions<string>, 'registry' | 'onWarn'>) {
  const layout = d.layout === undefined ? undefined : getOwn(registry?.layout ?? {}, d.layout);
  const derivePose = d.derivePose === undefined ? undefined : getOwn(registry?.derivePose ?? {}, d.derivePose);
  if (d.layout !== undefined && !layout) onWarn?.(`the layout "${d.layout}" is not in this scene's registry; its container opens without one`);
  if (d.derivePose !== undefined && !derivePose) onWarn?.(`"${d.derivePose}" is not in this scene's registry; the group it names it for keeps the box it was saved with`);
  return {
    ...(d.pickable === false ? { pickable: false } : {}), ...(d.scrollWithParent === false ? { scrollWithParent: false } : {}),
    ...(d.units ? { units: d.units } : {}), ...(d.lod ? { lod: d.lod } : {}),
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
 *
 * Drafts made without `pageGroups` carry no page's clip, so they want `pages: true` and a scene with those pages;
 * for any other scene draft with `pageGroups: true`, which keeps what each page cuts off cut.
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
