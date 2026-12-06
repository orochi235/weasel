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
} from '@weasel-js/core';
import type { SvgDraftPose } from './draftPose';
import type { SvgKitLeafData } from './fromKit';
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
 * `pathEffects` can derive it and each source is a leaf or an effect opened live earlier in the
 * drafts; the paths it was written as are left out. Otherwise it opens as a group of those paths,
 * and as nothing when it holds none.
 * A draft's name stays in its data as `label`. A draft's `locked` and `page` need the scene:
 * {@link addSvgDrafts} applies them, and {@link lockedSpecIds} says which specs to lock.
 */
export function svgDraftSpecs<TData, TLayer extends string>(
  drafts: readonly SvgSceneDraft<TData>[],
  opts: SvgDraftSpecsOptions<TLayer>,
): SvgDraftSpec<TData, TLayer>[] {
  // What an effect can read: every leaf, and each effect once it opens live.
  const readable = new Set(drafts.filter((d) => d.kind === 'mark').map((d) => d.id));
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
    };
    if (d.kind === 'group' && d.effect) {
      const sources = d.effect.sources;
      if (opts.pathEffects && sources?.every((s) => readable.has(s))) {
        skipped.add(d.id);
        readable.add(d.id);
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

/** Options for {@link addSvgDrafts}. */
export interface AddSvgDraftsOptions<TLayer extends string> {
  /** The layer every node goes on. */
  layer: TLayer;
  /** Put each root on the page the document wrote it in, where the scene has that page. Without, or where
   *  the document names none, each root goes on the page holding it. */
  pages?: boolean;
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
