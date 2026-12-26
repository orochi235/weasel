/**
 * The scene's own vocabulary in an SVG file: what a weasel scene holds that SVG has no word for. A node's
 * name, lock and other fields of its own (`sceneMetaFields`), a polygon's or star's generator, a path's editable
 * corners, a live path effect, a text frame's edge and shadow, a node's smallest size, the document's pages and layout, and the background under them each ride on
 * the element they belong to as attributes in the `wzs` namespace. `parseSvg` always reads it and the
 * document export always writes it, so any reader draws the file and weasel reopens what it was.
 */
import type { NamespaceMeta } from '../types';

/** The prefix the scene's vocabulary is written under. */
export const SCENE_META_PREFIX = 'wzs';

/** The URI of the scene's vocabulary. It names the namespace and does not resolve. */
export const SCENE_META_NS = 'urn:weasel-js:scene';

/** The scene vocabulary's prefix and URI, as `ParseOptions.namespaces` and `SerializeOptions.namespaces` take them. */
export const SCENE_META_NAMESPACES: Readonly<Record<string, string>> = Object.freeze({ [SCENE_META_PREFIX]: SCENE_META_NS });

/** The `wzs:` attributes an element carries, by local name. */
export type SceneMetaAttrs = Readonly<Record<string, string>>;

/** What `wzs:role` marks an element as: the clipped group a page's content is written in, the group a mark
 *  with children is written as, or a page's background. */
export const SCENE_ROLES = { page: 'page', mark: 'mark', background: 'background' } as const;

/** The `wzs:` attributes `node` carries, or `undefined` for none. */
export function sceneMetaOf(node: { meta?: NamespaceMeta } | undefined): SceneMetaAttrs | undefined {
  return node?.meta && Object.hasOwn(node.meta, SCENE_META_PREFIX) ? node.meta[SCENE_META_PREFIX]!.attrs : undefined;
}

/** `node` with `attrs` added to its `wzs:` attributes; `node` itself when `attrs` is empty. */
export function withSceneMeta<T extends { meta?: NamespaceMeta }>(node: T, attrs: SceneMetaAttrs): T {
  if (Object.keys(attrs).length === 0) return node;
  const bucket = sceneMetaBucketOf(node.meta);
  return { ...node, meta: { ...node.meta, [SCENE_META_PREFIX]: { ...bucket, attrs: { ...bucket?.attrs, ...attrs } } } };
}

/** The `wzs:` bucket of `meta`, a node's or the document's. */
export function sceneMetaBucketOf(meta: NamespaceMeta | undefined): NamespaceMeta[string] | undefined {
  return meta && Object.hasOwn(meta, SCENE_META_PREFIX) ? meta[SCENE_META_PREFIX] : undefined;
}

/** Whether `node` carries `wzs:role="<role>"`. */
export function hasSceneRole(node: { meta?: NamespaceMeta } | undefined, role: keyof typeof SCENE_ROLES): boolean {
  return sceneMetaOf(node)?.role === SCENE_ROLES[role];
}
