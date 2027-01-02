import type { DiagramRouter } from '../dataTypes';
import {
  LOOK_THEME, boxNode, kindOf, sceneStyles, stageStyle, typeColors, uniqueClusters, uniqueStages, wireEdges,
  type EffectLook, type LookThemeOptions, type RunRowOptions,
} from './draw';
import { hasEditorPorts, withEditorPorts } from './symbolParts';
import { branchNode, type BranchChoice } from './symbols';

/** Options for the `nodeGraph` look. */
export interface NodeGraphOptions extends RunRowOptions, LookThemeOptions {
  /** Default `'bezier'`. */
  router?: DiagramRouter;
  nodeGap?: number;
  rankGap?: number;
  /** A color per value type, over the palette's own. */
  colors?: Readonly<Record<string, string>>;
  /** Whether a stage lists its `params`. Default true. A decision's symbol
   *  does not show params either way. */
  showParams?: boolean;
  /** Default `'auto'`. */
  branch?: BranchChoice;
}

/** The node-graph look: every port a named row on its stage, a wire from port
 *  to port in the color of what it carries, flowing left to right. */
export const nodeGraph: EffectLook<NodeGraphOptions> = (pipeline, options = {}) => {
  const branchOptions = hasEditorPorts(options) ? withEditorPorts : <T extends object>(value: T) => value;
  const theme = options.theme ?? LOOK_THEME;
  const color = typeColors(pipeline, options.colors, theme.series);
  const stages = uniqueStages(pipeline);
  const nodes = stages.map((stage) => (kindOf(stage) === 'decision'
    ? { id: stage.id, ...branchNode(stage, pipeline, options.branch, branchOptions({ style: stageStyle(stage, theme) })) }
    : boxNode(stage, { showParams: options.showParams !== false, rowPorts: true, ports: [], run: options })));
  const edges = wireEdges(pipeline, color);

  return {
    data: { nodes, edges: edges.map((e) => e.edge), clusters: uniqueClusters(pipeline) },
    scene: {
      layout: 'layered',
      layoutOptions: {
        direction: 'right',
        ...(options.nodeGap !== undefined ? { nodeGap: options.nodeGap } : {}),
        ...(options.rankGap !== undefined ? { rankGap: options.rankGap } : {}),
      },
      router: options.router ?? 'bezier',
      ...sceneStyles(stages, edges, theme),
    },
    color,
  };
};
