import { solid } from '@weasel-js/paint';
import { asNodeId, createScene, type RectPose, pathNode } from '@weasel-js/core';
import type { ActionTunings } from '@weasel-js/routing';
import { ellipsePath, polygonFromPoints, type PolygonPath } from '@weasel-js/geom';
import { useLatest } from '@weasel-js/react';
import { useKneadTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import {
  type ConfigOf,
  defineInstrument,
  f,
  Lab,
  type RenderContext,
  type SceneTrialState,
  TrialSceneCanvas,
  useTrialScene,
} from '@weasel-js/labkit';
import { useMemo } from 'react';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { draw } from '@weasel-js/editing/presets';

const FEATURES = [draw, pathTools.paths, pathTools.knead] as const;

const config = f.schema({
  radiusPx: f.number(40).range(5, 150).step(1).suffix('px').label('Brush radius'),
  strength: f.number(0.6).range(0.05, 1).step(0.05).label('Strength'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

const kneadNode = (id: string, path: PolygonPath, color: string) =>
  pathNode(id, path, { fill: { paint: solid(color) }, stroke: { paint: solid('#2b2f36'), width: 2 } });

const createLabScene = () => {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [
      kneadNode('square', polygonFromPoints([{ x: 80, y: 80 }, { x: 260, y: 80 }, { x: 260, y: 260 }, { x: 80, y: 260 }]), '#d4a574'),
      kneadNode('circle', ellipsePath({ x: 330, y: 90, width: 170, height: 170 }), '#7fb069'),
    ],
  });
  scene.setSelection([asNodeId('square'), asNodeId('circle')]);
  return scene;
};

function KneadTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const scene = useTrialScene(ctx, createLabScene);
  const knead = useKneadTool();
  const tools = useMemo(() => ({ knead }), [knead]);
  // Thunked, so a change reaches a stroke already under way.
  const brush = useLatest(ctx.config);
  const tune = useMemo<ActionTunings>(() => ({
    knead: { params: () => ({ radiusPx: brush.current.radiusPx, strength: brush.current.strength }) },
  }), [brush]);
  return <TrialSceneCanvas features={FEATURES} scene={scene} trial={ctx.trial} tools={tools} tune={tune} />;
}

const kneadInstrument = defineInstrument<State, Config>({
  name: 'Knead',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'knead', label: 'Knead', icon: icon('path-tools:knead') },
    ],
    initial: 'knead',
  },
  render: (ctx) => <KneadTrial ctx={ctx} />,
});

export function KneadLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Knead" instruments={[kneadInstrument]} />
    </div>
  );
}
