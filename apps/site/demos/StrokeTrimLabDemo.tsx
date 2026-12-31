import { asNodeId, createScene, pathNode, type RectPose } from '@weasel-js/core';
import { pick, view } from '@weasel-js/editing/presets';
import { asPolygonPath, pathFromD, rectPath, type Path } from '@weasel-js/geom';
import {
  defineInstrument, f, Lab, TrialSceneCanvas, useTrialConfigChange, useTrialScene,
  type ConfigOf, type RenderContext, type SceneTrialState,
} from '@weasel-js/labkit';
import { dashForStrokeStyle, solid, type Fill, type Stroke, type StrokeAlign } from '@weasel-js/paint';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { PdfExport, SvgExport } from './StrokeTrimLabDemo.exports';
import s from './StrokeTrimLabDemo.module.css';

const config = f.schema({
  start: f.number(0.1).range(0, 1).step(0.01).label('Start'),
  end: f.number(0.8).range(0, 1).step(0.01).label('End'),
  pace: f.enum('length', ['length', 'anchor']).label('Pace'),
  dash: f.enum('solid', ['solid', 'dashed', 'dotted']).label('Style'),
  markers: f.boolean(true).label('Markers on the open curve'),
});
type Config = ConfigOf<typeof config>;
type Data = { path: Path; fill?: Fill; stroke: Stroke };
type State = SceneTrialState<Data, 'default', RectPose>;

/** The wheel zooms, so a cut can be looked at closely; the hand tool pans. */
const WHEEL_ZOOM = { pan: false, zoom: { wheel: 'plain' } } as const;

const rounded = (x: number, y: number, width: number, height: number, radius: number): Path => ({
  ...asPolygonPath(rectPath(x, y, width, height)),
  corners: Array.from({ length: 4 }, () => ({ shape: 'round' as const, radius })),
});

interface Shape {
  id: string;
  path: Path;
  /** Where the box differs from the path's own bounds, the node is stretched into it. */
  pose?: RectPose;
  width: number;
  align?: StrokeAlign;
  color: string;
  fill?: string;
  open?: boolean;
}

const SHAPES: Shape[] = [
  { id: 'curve', path: pathFromD('M40 140 C120 20 220 240 320 120 S420 60 460 140'), width: 4, color: '#3e4c59', open: true },
  { id: 'rounded', path: rounded(500, 40, 110, 110, 26), width: 4, color: '#a48bd4' },
  { id: 'stretched', path: rounded(640, 40, 50, 110, 18), pose: { x: 640, y: 40, width: 100, height: 110 }, width: 4, color: '#d4a574' },
  { id: 'inner', path: rectPath(60, 220, 120, 120), width: 14, align: 'inner', color: '#7fb069', fill: '#7fb06933' },
  { id: 'center', path: rectPath(320, 220, 120, 120), width: 14, color: '#7fb069', fill: '#7fb06933' },
  { id: 'outer', path: rectPath(580, 220, 120, 120), width: 14, align: 'outer', color: '#7fb069', fill: '#7fb06933' },
];

const strokeOf = ({ color, width, align = 'center', open }: Shape, cfg: Config): Stroke => ({
  paint: solid(color),
  width,
  align,
  dash: dashForStrokeStyle(cfg.dash, width),
  trim: { start: cfg.start, end: cfg.end, pace: cfg.pace },
  ...(open && cfg.markers ? { markerStart: 'dot', markerEnd: 'arrow' } : {}),
});

const dataOf = (shape: Shape, cfg: Config): Data => ({
  path: shape.path,
  ...(shape.fill ? { fill: { paint: solid(shape.fill) } } : {}),
  stroke: strokeOf(shape, cfg),
});

const createLabScene = (cfg: Config) => () =>
  createScene<Data, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: SHAPES.map((shape) => pathNode(shape.id, shape.path, dataOf(shape, cfg), { pose: shape.pose })),
  });

// The palette offers the hand and the select tool; each comes from a preset here.
const FEATURES = [view, pick] as const;

function TrimTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const scene = useTrialScene(ctx, createLabScene(ctx.config));
  // The strokes follow the panel, written inside its change's undo step.
  useTrialConfigChange<Config>((cfg) => {
    scene.batch('Stroke trim', () => {
      for (const shape of SHAPES) scene.update(asNodeId(shape.id), { data: dataOf(shape, cfg) });
    });
  });
  const version = JSON.stringify(ctx.config);
  return (
    <div className={s.trial}>
      <div className={s.canvas}>
        <TrialSceneCanvas scene={scene} trial={ctx.trial} features={FEATURES} defaultTools={['hand']} viewport={WHEEL_ZOOM} />
      </div>
      <aside className={s.exports} aria-label="Exports">
        <h3 className={s.heading}>Exported SVG</h3>
        <SvgExport scene={scene} version={version} />
        {/* A new configuration drops the PDF written under the last one. */}
        <PdfExport key={version} scene={scene} />
      </aside>
    </div>
  );
}

const trimInstrument = defineInstrument<State, Config>({
  name: 'Stroke trim',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    initial: 'hand',
    tools: [
      { id: 'hand', label: 'Hand', icon: icon('core:hand') },
      { id: 'select', label: 'Select', icon: icon('editing:select') },
    ],
  },
  render: (ctx) => <TrimTrial ctx={ctx} />,
});

export function StrokeTrimLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Stroke trim" instruments={[trimInstrument]} />
    </div>
  );
}
