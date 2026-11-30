import { useLatest } from '@weasel-js/core';
import { clamp } from '@weasel-js/geom';
import * as pathTools from '@weasel-js/path-tools/presets';
import { type ConfigOf, defineInstrument, f, Lab, type RenderContext, TrialSceneCanvas } from '@weasel-js/labkit';
import { createDrapePreset } from '@weasel-js/path-tools';
import { useMemo } from 'react';
import { icon } from '../icons.gen';
import { type PathLabState, usePathEditTrial } from './pathEditLabScene';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import * as presets from '@weasel-js/editing/presets';

const RADIUS_MIN = 10, RADIUS_MAX = 600, RADIUS_STEP = 5;

/** The radius a wheel scrub writes back: the drape reaches wider than the Radius slider runs, so hold it to the slider's range and step. */
export const scrubbedRadius = (px: number) => clamp(Math.round(px / RADIUS_STEP) * RADIUS_STEP, RADIUS_MIN, RADIUS_MAX);

const config = f.schema({
  drape: f.boolean(true).label('Drape'),
  radius: f.number(160).range(RADIUS_MIN, RADIUS_MAX).step(RADIUS_STEP).suffix('px').label('Radius'),
  falloff: f.enum('smooth', ['smooth', 'linear', 'sharp']).label('Falloff'),
});
type Config = ConfigOf<typeof config>;

/** A wave of nine smooth anchors, 60 apart. */
const WAVE = (() => {
  const pts = Array.from({ length: 9 }, (_, i) => ({ x: 60 + 60 * i, y: i % 2 ? 260 : 160 }));
  return pts.reduce(
    (d, p, i) => (i === 0 ? `M${p.x} ${p.y}` : `${d} C${pts[i - 1]!.x + 25} ${pts[i - 1]!.y} ${p.x - 25} ${p.y} ${p.x} ${p.y}`),
    '',
  );
})();

function DrapeTrial({ ctx }: { ctx: RenderContext<PathLabState, Config> }) {
  const { scene, selection, pathEdit } = usePathEditTrial(ctx, WAVE, { color: '#3478f6' });
  const live = useLatest(ctx);
  const features = useMemo(() => [presets.pick, presets.move, pathTools.paths, createDrapePreset(() => {
    const { drape, radius, falloff } = live.current.config;
    return drape
      ? { radiusPx: radius, falloff, onRadius: (px: number) => live.current.setConfig('radius', scrubbedRadius(px)) }
      : null;
  })] as const, [live]);

  return (
    <TrialSceneCanvas
      features={features}
      scene={scene}
      selection={selection}
      pathEdit={pathEdit}
      trial={ctx.trial}
    />
  );
}

const drapeInstrument = defineInstrument<PathLabState, Config>({
  name: 'Drape',
  config,
  initialState: () => ({ scene: null }),
  tools: { tools: [{ id: 'select', label: 'Select', icon: icon('editing:select') }] },
  render: (ctx) => <DrapeTrial ctx={ctx} />,
});

export function DrapeLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Drape" instruments={[drapeInstrument]} />
    </div>
  );
}
