/**
 * The node specs of a region — a container, a pool, or a lane — and its title,
 * which a stencil drawn on the canvas and a `DiagramData` container both build
 * from.
 */
import type { ClusterInset } from '../cluster';
import type { AddNodeSpec, NodeId, PoseComposition, RectPose } from '@weasel-js/core';
import { DEFAULT_NODE_STYLE, outlineOf, type DiagramSceneData, type NodeStyle } from '../dataTypes';
import { DEFAULT_FONT } from '../edgeLabel';
import { CONTAINER_LAYOUTS, containerShape } from './layouts';
import { MIN_LANE_SIZE } from './laneStack';
import { titlePose } from './titlePose';
import { bodyBox, titleIdOf, type ContainerRole, type DiagramContainer } from './trait';

/** How many lanes a new pool starts with. */
const NEW_POOL_LANES = 2;

/** A region's node spec, always with an id. */
export type RegionSpec<TLayer extends string> = AddNodeSpec<DiagramSceneData, TLayer, RectPose> & { id: NodeId };

/** Options for `containerBuild`. */
export interface ContainerBuildOptions<TLayer extends string> {
  layer: TLayer;
  newId: () => string;
  /** The box's fill, stroke and title colors. Default `diagramScene`'s node style. */
  style?: NodeStyle;
  /** The container the new one goes in. Default the top level. */
  parent?: string | null;
  /** A pool's header colors and its lanes' bodies in turn. Default `style` for both. */
  laneStyles?: { header: NodeStyle; bodies: readonly NodeStyle[] };
  /** The font size of the theme the scene is in, which a theme change moves the titles from. Default the scene's
   *  theme's. */
  themeFontSize?: number;
  /** How the scene stores a child's pose under its parent: each lane and title is stored by it. Pass the scene's
   *  `composition`. Default `RIGID_POSE_COMPOSITION`, `diagramScene`'s default. */
  composition?: PoseComposition<RectPose>;
}

/** Options for {@link regionSpecs}. */
export interface RegionOptions<TLayer extends string> {
  id: string;
  layer: TLayer;
  /** Default the top level. */
  parent?: string | null;
  /** Default `diagramScene`'s node style. */
  style?: NodeStyle;
  /** Marks a region whose box is fitted to its members each time it is built from data. */
  fitted?: boolean;
  /** The room a fitted region keeps around its members (`DiagramContainer.inset`). */
  inset?: ClusterInset;
  /** A container's reorder axis. */
  reorder?: 'x' | 'y';
  /** The title's family. Default sans-serif. */
  fontFamily?: string;
  /** As {@link ContainerBuildOptions.themeFontSize}. */
  themeFontSize?: number;
}

function regionData(role: ContainerRole, axis: 'x' | 'y', style: NodeStyle, opts: Pick<RegionOptions<string>, 'fitted' | 'inset' | 'reorder'>): DiagramSceneData {
  const { fitted, inset, reorder } = opts;
  const container: DiagramContainer = {
    role, header: containerShape(role, axis).header, ...(fitted === true ? { fitted: true, ...(inset !== undefined ? { inset } : {}) } : {}),
    ...(reorder !== undefined ? { reorder } : {}),
  };
  return {
    diagram: { outline: 'rect', container },
    ...(role === 'lane' ? {} : { fill: { paint: { color: style.fill } } }),
    stroke: { paint: { color: style.stroke }, ...outlineOf(style, role === 'lane' ? 'lane' : 'region') },
  };
}

const titleData = (
  text: string, style: NodeStyle, { fontFamily = DEFAULT_FONT.fontFamily, themeFontSize }: Pick<RegionOptions<string>, 'fontFamily' | 'themeFontSize'>,
): DiagramSceneData => ({
  text,
  style: { fontFamily, fontSize: 13, fontWeight: 700, align: 'center' },
  ...(themeFontSize !== undefined ? { themeFontSize } : {}),
  verticalAlign: 'center',
  fill: { paint: { color: style.text } },
});

/** The node specs of one region, and its title unless `title` is null. */
export function regionSpecs<TLayer extends string>(
  role: ContainerRole, axis: 'x' | 'y', pose: RectPose, title: string | null, opts: RegionOptions<TLayer>,
): RegionSpec<TLayer>[] {
  const style = opts.style ?? DEFAULT_NODE_STYLE;
  const { layout, header } = containerShape(role, axis);
  const region: RegionSpec<TLayer> = {
    id: opts.id as NodeId, kind: 'mark', layer: opts.layer, pose, parent: (opts.parent ?? null) as NodeId | null,
    data: regionData(role, axis, style, opts), layout: CONTAINER_LAYOUTS[layout],
  };
  if (title === null) return [region];
  return [region, {
    id: titleIdOf(opts.id) as NodeId, kind: 'mark', layer: opts.layer, parent: opts.id as NodeId, pickable: false,
    pose: titlePose(pose, header), data: titleData(title, style, opts),
  }];
}

/** The style of a pool's lane at place `i` in its stack, its `bodies` taken in turn; undefined for none. */
export const laneBodyStyle = (bodies: readonly NodeStyle[], i: number): NodeStyle | undefined =>
  bodies.length > 0 ? bodies[i % bodies.length] : undefined;

/** A new pool's lane titles: `titles`, default `Lane 1` and `Lane 2`. */
export const firstLaneTitles = (titles?: readonly string[]): readonly string[] =>
  titles ?? Array.from({ length: NEW_POOL_LANES }, (_, i) => `Lane ${i + 1}`);

/** A new pool drawn at `at`, grown along its stack where `count` lanes of the least size would not fit. */
export function poolHolding(at: RectPose, axis: 'x' | 'y', count: number): RectPose {
  const least = count * MIN_LANE_SIZE;
  if (axis === 'y') return at.height >= least ? at : { ...at, height: least };
  return at.width >= least ? at : { ...at, width: least };
}

/** The lane specs a new pool at `at` starts with: one per title in `titles`, default {@link firstLaneTitles}. */
export function firstLanes<TLayer extends string>(
  poolId: string, axis: 'x' | 'y', at: RectPose, opts: ContainerBuildOptions<TLayer>,
  titles: readonly string[] = firstLaneTitles(),
): RegionSpec<TLayer>[] {
  const { header } = containerShape('pool', axis);
  const size = Math.max(MIN_LANE_SIZE, (axis === 'y' ? at.height : at.width) / Math.max(1, titles.length));
  const body = bodyBox(at, header);
  const out: RegionSpec<TLayer>[] = [];
  for (let i = 0; i < titles.length; i++) {
    const pose: RectPose = axis === 'y'
      ? { x: body.x, y: at.y + i * size, width: body.width, height: size }
      : { x: at.x + i * size, y: body.y, width: size, height: body.height };
    const style = laneBodyStyle(opts.laneStyles?.bodies ?? [], i) ?? opts.style;
    out.push(...regionSpecs('lane', axis, pose, titles[i]!, {
      id: opts.newId(), layer: opts.layer, parent: poolId, ...(style ? { style } : {}),
      ...(opts.themeFontSize !== undefined ? { themeFontSize: opts.themeFontSize } : {}),
    }));
  }
  return out;
}
