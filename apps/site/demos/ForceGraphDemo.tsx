import { useMemo, useState } from 'react';
import { SceneCanvas, asNodeId, createDragPanContribution, useScene } from '@weasel-js/core';
import { defineTool, type Action } from '@weasel-js/routing';
import * as corePresets from '@weasel-js/core/presets';
import type { RenderLayer, Tool } from '@weasel-js/core';
import { ellipsePath, linePath } from '@weasel-js/geom';
import { bodyPredicate } from '@weasel-js/gestures';
import { solid } from '@weasel-js/paint';
import { integer, present } from '@weasel-js/quantity';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RunningSimulation } from '@weasel-js/simulation';
import { useSimulation } from '@weasel-js/simulation/react';
import { Button } from '@weasel-js/ui/components/Button';
import { Select } from '@weasel-js/ui/components/Select';
import {
  GRAPH_SIZES, graphForces, makeGraph, type GraphLink, type GraphNode, type GraphSize,
} from './forceGraph/graph';
import { bakeGraphPoses, graphPose, syncGraphPoses, type GraphPose } from './forceGraph/overrides';
import s from './ForceGraphDemo.module.css';
import { DemoStage } from './DemoStage';

const BOUNDS = { width: 600, height: 400 };
const GROUP_COLORS = ['#e25c4c', '#4ca7e2', '#5cc46e', '#e2b34c', '#9c6cd4'];
const PAN_ON_DRAG = [createDragPanContribution()];

const graphOf = (size: GraphSize) => ({ size, ...makeGraph(size, BOUNDS) });

const markOf = (n: GraphNode, radius: number) => ({
  id: asNodeId(n.id),
  kind: 'mark' as const,
  layer: 'graph' as const,
  pose: graphPose(n, radius),
  data: { group: n.group },
});

/** Every edge, drawn by one layer. It reads the simulation's nodes, which the forces mutate in
 *  place; the repaint a tick's pose overrides cause is what runs it again. */
const edgesLayer = (links: readonly GraphLink[]): RenderLayer<unknown> => ({
  id: 'force-graph-edges',
  label: 'Edges',
  space: 'world',
  draw: (): DrawCommand[] => links.map(({ source, target }) => ({
    kind: 'path',
    // `forceLink` has replaced each end's id with its node.
    path: linePath(source as GraphNode, target as GraphNode),
    stroke: { paint: solid('#aab'), width: { px: 1 } },
  })),
});

/** Drag-to-pin. Pinning writes the simulation node's `fx`/`fy`, not the scene pose:
 *  the simulation owns positions, and its tick shows them. */
function usePinTool(sim: RunningSimulation<GraphNode>): Tool {
  return useMemo(() => {
    const pin: Action = {
      id: 'forceGraph.pin',
      label: 'Pin graph node',
      requires: ['nodeAtPoint'],
      cursor: 'grab',
      activeCursor: 'grabbing',
      invoker: {
        timing: 'ongoing',
        start(ctx) {
          const id = ctx.deps.nodeAtPoint?.(ctx.world);
          const node = sim.nodes.find((n) => n.id === id);
          if (!node) return {};
          node.fx = node.x;
          node.fy = node.y;
          sim.alphaTarget(0.3).restart();
          return {
            kind: 'pin',
            onMove(move) {
              node.fx = move.world.x;
              node.fy = move.world.y;
            },
            onEnd() {
              node.fx = null;
              node.fy = null;
              sim.alphaTarget(0);
            },
          };
        },
      },
    };
    return defineTool({
      id: 'pin',
      cursor: 'grab',
      actions: [pin],
      // A node body rather than any drag, so a drag on empty canvas falls through to PAN_ON_DRAG.
      bindings: [{
        spec: {
          kind: 'drag',
          target: { kindOf: bodyPredicate((body) => body === 'selected-body' || body === 'unselected-body') },
        },
        actionId: 'forceGraph.pin',
      }],
    });
  }, [sim]);
}

export function ForceGraphDemo() {
  const [graph, setGraph] = useState(() => graphOf(GRAPH_SIZES[0]));
  const [settled, setSettled] = useState(false);
  const { size, nodes, links } = graph;

  const scene = useScene<{ group: number }, 'graph', GraphPose>({
    systemLayers: [{ id: 'graph' }],
    initial: nodes.map((n) => markOf(n, size.radius)),
  });

  const [forces] = useState(() => graphForces(size, links, BOUNDS));
  const sim = useSimulation<GraphNode>({
    nodes,
    forces,
    onTick: () => {
      syncGraphPoses(scene, nodes, size.radius);
      setSettled(false);
    },
    onEnd: () => {
      bakeGraphPoses(scene, nodes, size.radius);
      setSettled(true);
    },
  });

  /** Throw the graph away and settle a fresh one of `next` size. */
  const regenerate = (next: GraphSize): void => {
    const fresh = graphOf(next);
    setGraph(fresh);
    scene.overrides.clearAll();
    scene.removeMany([...scene.nodes.keys()]);
    for (const n of fresh.nodes) scene.add(markOf(n, next.radius));
    sim.setNodes(fresh.nodes).setForces(graphForces(next, fresh.links, BOUNDS)).alpha(1).restart();
  };

  const pin = usePinTool(sim);
  const tools = useMemo(() => ({ pin }), [pin]);
  const edges = useMemo(() => ({ layer: edgesLayer(links), before: 'scene' }), [links]);

  return (
    <div className={s.stack}>
      <div className={s.controls}>
        <Select
          label="Nodes"
          orientation="row"
          width="fit"
          options={GRAPH_SIZES.map((g) => ({ value: String(g.count), label: present(g.count, integer()).text }))}
          selectedKey={String(size.count)}
          onSelectionChange={(count) => regenerate(GRAPH_SIZES.find((g) => String(g.count) === count)!)}
        />
        <Button onClick={() => sim.alpha(1).restart()}>Reheat</Button>
        <Button onClick={() => regenerate(size)}>Regenerate</Button>
        <span className={s.readout}>
          {present(size.links, integer()).text} edges, {settled ? 'settled' : 'settling'}
        </span>
      </div>
      <div className={s.canvas}>
        <DemoStage {...BOUNDS}>
          <SceneCanvas
            className="ckd-canvas"
            features={[corePresets.view]}
            scene={scene}
            tools={tools}
            defaultActiveTool="pin"
            ambient={PAN_ON_DRAG}
            layers={{
              scene: {
                drawOne: (node, pose): DrawCommand[] => [{
                  kind: 'path',
                  path: ellipsePath(pose),
                  fill: { paint: solid(GROUP_COLORS[node.data.group]) },
                  stroke: { paint: solid('#fff'), width: { px: Math.min(1.5, pose.width / 8) } },
                }],
              },
              edges,
            }}
          />
        </DemoStage>
      </div>
    </div>
  );
}
