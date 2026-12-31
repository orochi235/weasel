import { solid } from '@weasel-js/paint';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, pathSnapSource } from '@weasel-js/core';
import { ellipsePath, pathFromD } from '@weasel-js/geom';
import { usePenTool } from '@weasel-js/path-tools';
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
import * as textTools from '@weasel-js/text-tools/presets';
import { strokeNode } from './pathEditLabScene';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { draw } from '@weasel-js/editing/presets';

const config = f.schema({
  kinds: f.group({
    anchor: f.boolean(true).label('Anchors and corners'),
    center: f.boolean(true).label('Box centers'),
    intersection: f.boolean(true).label('Intersections'),
    tangent: f.boolean(true).label('Tangent points'),
    perpendicular: f.boolean(true).label('Perpendicular foot'),
    midpoint: f.boolean(true).label('Midpoints'),
    extremum: f.boolean(true).label('Curve extremes'),
    quadrant: f.boolean(true).label('Quadrant points'),
    nearest: f.boolean(true).label('Nearest on path'),
  }).section('Snap to'),
  radius: f.number(8).range(2, 24).step(1).suffix('px').label('Snap radius'),
  marker: f.boolean(true).label('Show marker'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', unknown>;

const box = (id: string, pose: { x: number; y: number; width: number; height: number }, data: unknown) =>
  ({ id: asNodeId(id), kind: 'mark' as const, layer: 'default' as const, parent: null, pose, data });

const createLabScene = () =>
  createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'default' }],
    initial: [
      strokeNode('rise', pathFromD('M80 380 L520 50'), { color: '#7fb069' }),
      strokeNode('fall', pathFromD('M80 80 L560 440'), { color: '#7fb069' }),
      strokeNode('ring', ellipsePath({ x: 560, y: 140, width: 160, height: 160 }), { color: '#a48bd4', fill: '#a48bd433' }),
      strokeNode('wave', pathFromD('M80 470 C200 380 360 560 520 470'), { color: '#d4a574' }),
      box('note', { x: 600, y: 380, width: 120, height: 40 }, { text: 'Snap to my box', fill: { paint: solid('#e8e0d4') } }),
      box('card', { x: 600, y: 480, width: 120, height: 60 }, { fill: { paint: solid('#7ab8d455') } }),
    ],
  });

function PathSnapTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const pen = usePenTool();
  const scene = useTrialScene(ctx, createLabScene);
  const { kinds, radius, marker } = ctx.config;
  const snap = useMemo(
    () => ({ sources: [pathSnapSource({ kinds: { ...kinds }, reachPx: radius })], readout: marker }),
    [kinds, radius, marker],
  );
  return (
    <TrialSceneCanvas
      features={[draw, pathTools.paths, textTools.text]}
      defaultTools={['line']}
      tools={{ pen }}
      scene={scene}
      trial={ctx.trial}
      snap={snap}
    />
  );
}

const snapInstrument = defineInstrument<State, Config>({
  name: 'Path snapping',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    initial: 'line',
    tools: [
      { id: 'line', label: 'Line', icon: icon('editing:line') },
      { id: 'pen', label: 'Pen', icon: icon('core:pen') },
      { id: 'select', label: 'Select', icon: icon('editing:select') },
    ],
  },
  render: (ctx) => <PathSnapTrial ctx={ctx} />,
});

export function PathSnapLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Path snapping" instruments={[snapInstrument]} />
    </div>
  );
}
