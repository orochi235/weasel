/**
 * The container trait: what makes a core `GroupNode` a diagram container,
 * a pool, or one of a pool's lanes, and where its header is.
 */
import type { ClusterInset } from '../cluster';
import type { Outline } from '../outline';
import { DIAGRAM_TRAIT_KEY } from '../trait';
import type { SavedNode } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';

/** Which kind of region a container is. */
export type ContainerRole = 'container' | 'pool' | 'lane';

/** The strip a container's title sits in, along one side. */
export interface ContainerHeader {
  side: 'top' | 'left';
  /** Its depth into the container, in world units. */
  size: number;
}

/** The container half of a diagram node's trait, under `data.diagram.container`. */
export interface DiagramContainer {
  role: ContainerRole;
  header?: ContainerHeader;
  /** Its box is fitted to its members (`DataContainer` with no `box`): each time the diagram is built from
   *  data, and after each layout write or live frame that moves them. A move that carries it along is no
   *  edit of its own. A layout treats it as a cluster. */
  fitted?: true;
  /** The room a fitted container keeps around what it holds, header included. Default its header and
   *  `DEFAULT_CLUSTER_INSET` all round. */
  inset?: ClusterInset;
  /** The size it was built at where its data set none: a pool's or an empty container's, or a lane's along its pool's
   *  stack. While its box keeps that size, nobody has set one ({@link keepsLaidOutSize}). */
  laidOut?: { width?: number; height?: number };
  /** A container whose members are reordered along this axis (`DataContainer.reorder`). */
  reorder?: 'x' | 'y';
}

function traitOf(node: { data: unknown }): Record<string, unknown> | null {
  const data = node.data;
  if (data === null || typeof data !== 'object') return null;
  const trait = (data as Record<string, unknown>)[DIAGRAM_TRAIT_KEY];
  return trait !== null && typeof trait === 'object' ? (trait as Record<string, unknown>) : null;
}

/** The container trait on a node's data, or `null`. */
export function diagramContainerOf(node: { data: unknown }): DiagramContainer | null {
  const c = traitOf(node)?.container;
  return c !== null && typeof c === 'object' && typeof (c as DiagramContainer).role === 'string'
    ? (c as DiagramContainer)
    : null;
}

/** The outline a lane draws. A lane takes no connectors, so the participant
 *  reader passes over it, and the shape painter asks here instead. */
export function laneOutlineOf(node: { data: unknown }): Outline | undefined {
  if (diagramContainerOf(node)?.role !== 'lane') return undefined;
  return traitOf(node)?.outline as Outline | undefined;
}

/** Whether a region standing at `pose` still has the size its build gave it, rather than one somebody set. */
export const keepsLaidOutSize = ({ laidOut }: DiagramContainer, pose: { width: number; height: number }): boolean =>
  laidOut !== undefined && (laidOut.width ?? pose.width) === pose.width && (laidOut.height ?? pose.height) === pose.height;

/** Whether `c` is a container whose box is fitted to its members, which a layout keeps as a cluster. */
export const isFittedContainer = (c: DiagramContainer): boolean => c.role === 'container' && c.fitted === true;

/** The header a layout lays `container` out under: its trait's own, or `fallback` where its node carries none. */
export const layoutHeaderOf = <H extends ContainerHeader | undefined>(container: { node?: { data: unknown } }, fallback: H): ContainerHeader | H =>
  (container.node === undefined ? undefined : diagramContainerOf(container.node)?.header) ?? fallback;

const LAYOUT_HEADER = new WeakMap<object, ContainerHeader>();

/** `layout`, marked as laying out a container whose node carries no header under `header`, which
 *  {@link regionHeaderOf} reads. */
export function headedBy<L extends object>(layout: L, header: ContainerHeader | undefined): L {
  if (header !== undefined) LAYOUT_HEADER.set(layout, header);
  return layout;
}

/** The header a container is laid out under: its trait's own, else the one its layout falls back to (see
 *  {@link headedBy}); undefined with neither. Every reader of a region's header outside its layout asks here. */
export function regionHeaderOf(node: { data: unknown; layout?: unknown }): ContainerHeader | undefined {
  const own = diagramContainerOf(node)?.header;
  if (own !== undefined) return own;
  return typeof node.layout === 'object' && node.layout !== null ? LAYOUT_HEADER.get(node.layout) : undefined;
}

/** The initial id assigned when building a region's title. */
export const titleIdOf = (containerId: string): string => `${containerId}/title`;

/** Find the marked title among a region's children. Older scenes use the title's original id. */
export function findRegionTitle<T>(
  region: string, children: readonly T[], idOf: (child: T) => string, dataOf: (child: T) => unknown,
): T | undefined {
  const legacy = titleIdOf(region);
  return children.find((child) => (dataOf(child) as { regionTitle?: unknown } | null | undefined)?.regionTitle === true)
    ?? children.find((child) => idOf(child) === legacy);
}

/** The title child of a region in a scene, if it has one. */
export function regionTitleId<T extends string>(
  scene: { childrenOf(id: never): readonly T[]; get(id: never): { data: unknown } | undefined }, region: string,
): T | undefined {
  return findRegionTitle(region, scene.childrenOf(region as never), (id) => id, (id) => scene.get(id as never)?.data);
}

/** Give saved titles the same structural association as newly built titles. */
export function upgradeRegionTitle(node: SavedNode): SavedNode {
  const data = node.data as { text?: unknown; regionTitle?: unknown } | null | undefined;
  if (node.parent == null || node.id !== titleIdOf(node.parent) || node.pickable !== false || typeof data?.text !== 'string' || data.regionTitle === true) return node;
  return { ...node, data: { ...data, regionTitle: true } };
}

/** The header strip of a container at `bounds`; null with no header. */
export function headerBox(bounds: Rect, header: ContainerHeader | undefined): Rect | null {
  if (header === undefined) return null;
  // A depth that is negative or not a number is none: the header never reaches past the container's start.
  const depth = (extent: number) => (header.size > 0 ? Math.min(header.size, extent) : 0);
  return header.side === 'top'
    ? { x: bounds.x, y: bounds.y, width: bounds.width, height: depth(bounds.height) }
    : { x: bounds.x, y: bounds.y, width: depth(bounds.width), height: bounds.height };
}

/** What a container at `bounds` holds members in: everything past its header. */
export function bodyBox(bounds: Rect, header: ContainerHeader | undefined): Rect {
  const h = headerBox(bounds, header);
  if (h === null) return { ...bounds };
  return header!.side === 'top'
    ? { x: bounds.x, y: bounds.y + h.height, width: bounds.width, height: bounds.height - h.height }
    : { x: bounds.x + h.width, y: bounds.y, width: bounds.width - h.width, height: bounds.height };
}
