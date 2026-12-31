import { useMemo, useState } from 'react';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { draw } from '@weasel-js/editing/presets';
import { DEG_TO_RAD } from '@weasel-js/geom';
import { createGridPreset } from '@weasel-js/guides';
import {
  defineInstrument, f, Lab, TrialSceneCanvas, useTrialScene, useTrialSceneReset,
  type ConfigOf, type RenderContext, type SceneTrialState,
} from '@weasel-js/labkit';
import {
  createMeasurements, createMeasurementsContribution, measureEndSource, measureNode, MeasureReadout, useMeasureTools,
} from '@weasel-js/measure';
import { solid } from '@weasel-js/paint';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import s from './MeasureLabDemo.module.css';

const config = f.schema({
  snap: f.boolean(true).label('Snap to grid'),
  spacing: f.number(20).range(5, 80).step(5).suffix('px').label('Grid spacing'),
  angleStep: f.number(15).range(5, 90).step(5).suffix('°').label('Shift angle step'),
});
type Config = ConfigOf<typeof config>;
type Layer = 'default' | 'annotations';
type State = SceneTrialState<unknown, Layer, RectPose>;

const ANNOTATIONS: Layer = 'annotations';

const shape = (id: string, x: number, y: number, width: number, height: number, color: string) => ({
  id: asNodeId(id),
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x, y, width, height },
  data: { fill: { paint: solid(color) } },
});

/** The green square's corner to the gray target's: Move by lands one on the other. */
const OFFSET = { start: { x: 60, y: 60 }, end: { x: 300, y: 180 } };
/** A line rising at 30°: Rotate by turns the selection the same way. */
const RISE = { start: { x: 440, y: 300 }, end: { x: 440 + 100 * Math.cos(Math.PI / 6), y: 300 - 100 * Math.sin(Math.PI / 6) } };

// The offset is added last, so with nothing picked it is the one the commands use.
const createLabScene = () =>
  createScene<unknown, Layer, RectPose>({
    systemLayers: [{ id: 'default' }, { id: ANNOTATIONS, annotation: true }],
    initial: [
      shape('target', 300, 180, 80, 80, '#d4d4d4'),
      shape('mover', 60, 60, 80, 80, '#7fb069'),
      shape('bar', 440, 60, 140, 40, '#a48bd4'),
      measureNode(asNodeId('rise'), ANNOTATIONS, RISE.start, RISE.end),
      measureNode(asNodeId('offset'), ANNOTATIONS, OFFSET.start, OFFSET.end),
    ],
  });

/** A measurement's ends snap a drawing within reach; past them it takes the grid. */
const SNAP = { sources: [measureEndSource()] };

function MeasureTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const scene = useTrialScene(ctx, createLabScene);
  const { snap, spacing, angleStep } = ctx.config;
  const [measurements] = useState(() => createMeasurements({ layer: ANNOTATIONS }));
  useTrialSceneReset(scene, () => {
    measurements.picked.set(null);
    measurements.draft.set(null);
  });
  const tools = useMeasureTools({ measurements, angleStep: angleStep * DEG_TO_RAD });
  const ambient = useMemo(() => [createMeasurementsContribution(scene, measurements)], [scene, measurements]);
  const grid = useMemo(() => createGridPreset({ spacing, accentEvery: 5, snap: snap ? {} : false }), [snap, spacing]);

  return (
    <div className={s.stage}>
      <TrialSceneCanvas
        features={[draw, grid]}
        defaultTools={['rect']}
        tools={tools}
        ambient={ambient}
        scene={scene}
        trial={ctx.trial}
        snap={SNAP}
      />
      <MeasureReadout scene={scene} measurements={measurements} />
    </div>
  );
}

const measureInstrument = defineInstrument<State, Config>({
  name: 'Measure',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'measure', label: 'Measure', icon: icon('core:measure') },
      { id: 'rect', label: 'Rectangle', icon: icon('editing:rect') },
    ],
  },
  render: (ctx) => <MeasureTrial ctx={ctx} />,
});

export function MeasureLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Measure, then transform" instruments={[measureInstrument]} />
    </div>
  );
}
