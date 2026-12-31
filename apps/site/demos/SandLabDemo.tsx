import { solid } from '@weasel-js/paint';
import { asNodeId, createScene, type RectPose, pathNode } from '@weasel-js/core';
import type { ActionTunings } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { usePathEditMode, useSandTool } from '@weasel-js/path-tools';
import * as pathTools from '@weasel-js/path-tools/presets';
import {
  type ConfigOf, defineInstrument, f, Lab, type RenderContext, type SceneTrialState,
  TrialSceneCanvas, useTrialScene, useTrialSceneReset,
} from '@weasel-js/labkit';
import { useMemo } from 'react';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { draw } from '@weasel-js/editing/presets';

const FEATURES = [draw, pathTools.paths, pathTools.sand] as const;

const config = f.schema({
  radiusPx: f.number(16).range(4, 60).step(1).suffix('px').label('Brush radius'),
  // The Simplify command's own range and default, in world units off the original.
  tolerance: f.number(1).range(0.1, 20).step(0.1).label('Tolerance'),
});
type Config = ConfigOf<typeof config>;
type State = SceneTrialState<unknown, 'default', RectPose>;

type Point = { x: number; y: number };

const r2 = (n: number) => n.toFixed(2);

/** A freehand-style loop sampled every couple of units as straight segments,
 *  the way a pencil records one: almost every anchor is redundant. */
function scribbleD(): string {
  const pts: Point[] = [];
  for (let i = 0; i <= 240; i++) {
    const t = (i / 240) * Math.PI * 2.4;
    pts.push({ x: 60 + i * 1.5 + 30 * Math.sin(t * 2), y: 150 + 70 * Math.sin(t) + 25 * Math.cos(t * 3) });
  }
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${r2(p.x)} ${r2(p.y)}`).join(' ');
}

/** A cog: a ring of small square teeth on a circle, each tooth's corners a
 *  feature a deleting brush would erase and a simplifying one keeps. */
function cogD(cx: number, cy: number): string {
  const teeth = 12;
  const inner = 70, outer = 84;
  const parts: string[] = [];
  for (let k = 0; k < teeth; k++) {
    const a0 = (k / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const ring = [
      [inner, a0], [inner, a0 + step * 0.25], [inner, a0 + step * 0.5],
      [outer, a0 + step * 0.5], [outer, a0 + step * 0.75], [inner, a0 + step * 0.75],
    ] as const;
    for (const [rad, a] of ring) {
      parts.push(`${parts.length === 0 ? 'M' : 'L'}${r2(cx + rad * Math.cos(a))} ${r2(cy + rad * Math.sin(a))}`);
    }
  }
  return `${parts.join(' ')} Z`;
}

export const SEEDED_PATH_ID = 'scribble';

const sandNode = (id: string, d: string, fill: string | null, stroke = { color: '#1a130d', width: 2 }) => pathNode(id, d, {
  ...(fill ? { fill: { paint: solid(fill) } } : {}),
  stroke: { paint: solid(stroke.color), width: stroke.width },
});

const createLabScene = () => {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    initial: [
      sandNode(SEEDED_PATH_ID, scribbleD(), null, { color: '#d9480f', width: 3 }),
      sandNode('cog', cogD(520, 340), '#e0a458'),
    ],
  });
  scene.setSelection([asNodeId(SEEDED_PATH_ID)]);
  return scene;
};

// Each edit is its own undo step, as the lab's Undo button steps them.
const NO_MODE_JOURNAL = (): boolean => false;

function BrushTrial({ ctx }: { ctx: RenderContext<State, Config> }) {
  const scene = useTrialScene(ctx, createLabScene);
  const { modes, pathEdit } = usePathEditMode(scene, { id: SEEDED_PATH_ID, journalSoftModes: NO_MODE_JOURNAL });
  // The mode opens on the path only as it mounts; a Reset reopens it here, on the fresh scene's selection.
  useTrialSceneReset(scene, () => {
    pathEdit.setEditingId(SEEDED_PATH_ID);
    pathEdit.setSelectedAnchors(new Set());
  });
  const sand = useSandTool();
  const tools = useMemo(() => ({ sand }), [sand]);
  const brush = useLatest(ctx.config);
  // Thunked, so a change reaches a stroke already under way.
  const tune = useMemo<ActionTunings>(() => ({
    sand: {
      params: () => ({ radiusPx: brush.current.radiusPx, tolerance: brush.current.tolerance }),
    },
  }), [brush]);

  return (
    <TrialSceneCanvas
      features={FEATURES}
      scene={scene}
      trial={ctx.trial}
      modes={modes}
      pathEdit={pathEdit}
      tools={tools}
      tune={tune}
    />
  );
}

const brushInstrument = defineInstrument<State, Config>({
  name: 'Sand',
  config,
  initialState: () => ({ scene: null }),
  tools: {
    tools: [
      { id: 'select', label: 'Select', icon: icon('editing:select') },
      { id: 'anchors', label: 'Anchors', icon: icon('core:anchors') },
      { id: 'sand', label: 'Sand', icon: icon('core:sand') },
    ],
    initial: 'sand',
  },
  render: (ctx) => <BrushTrial ctx={ctx} />,
});

export function SandLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Sand" instruments={[brushInstrument]} />
    </div>
  );
}
