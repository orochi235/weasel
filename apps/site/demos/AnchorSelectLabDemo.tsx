import type { ActionTunings } from '@weasel-js/routing';
import { PathBuilder } from '@weasel-js/geom';
import * as pathTools from '@weasel-js/path-tools/presets';
import {
  type ConfigOf,
  defineInstrument,
  f,
  Lab,
  type RenderContext,
  TrialSceneCanvas,
} from '@weasel-js/labkit';
import { ActionBar } from '@weasel-js/ui/components/ActionBar';
import { useMemo } from 'react';
import { type PathLabState, usePathEditTrial } from './pathEditLabScene';
import { OpeningSteps, PathLabStage } from './pathLab/pathLab';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import { icon } from '../icons.gen';
import { draw } from '@weasel-js/editing/presets';
import * as pathToolsGroups from '@weasel-js/path-tools/groups';

const config = f.schema({
  n: f.number(4).range(2, 8).step(1).label('Every Nth: N'),
});
type Config = ConfigOf<typeof config>;

/** A closed flower: smooth petal tips between corner notches, 16 anchors. */
function flower() {
  const b = new PathBuilder();
  const cx = 300, cy = 220, inner = 70, outer = 170, petals = 8;
  const at = (r: number, a: number) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  const step = (Math.PI * 2) / petals;
  const start = at(inner, 0);
  b.moveTo(start.x, start.y);
  for (let k = 0; k < petals; k++) {
    const tipAngle = (k + 0.5) * step;
    const tip = at(outer, tipAngle);
    // The tip's handles run along the rim, so it is smooth.
    const h = 45;
    const tx = -Math.sin(tipAngle) * h, ty = Math.cos(tipAngle) * h;
    const notch = at(inner, (k + 1) * step);
    const from = at(inner, k * step);
    b.curveTo(from.x, from.y, tip.x - tx, tip.y - ty, tip.x, tip.y);
    b.curveTo(tip.x + tx, tip.y + ty, notch.x, notch.y, notch.x, notch.y);
  }
  return b.close().build();
}

const FLOWER = flower();
const features = [draw, pathTools.paths, pathTools.anchorSelection] as const;

function AnchorSelectTrial({ ctx }: { ctx: RenderContext<PathLabState, Config> }) {
  const { scene, selection, pathEdit } = usePathEditTrial(ctx, FLOWER, { fill: '#f2c6de' });
  const { n } = ctx.config;
  const tune = useMemo<ActionTunings>(() => ({ selectEveryNthAnchor: { params: { n } } }), [n]);
  return (
    <PathLabStage bar={<ActionBar group={pathToolsGroups.anchorSelection} />}>
      <TrialSceneCanvas
        features={features}
        scene={scene}
        trial={ctx.trial}
        selection={selection}
        pathEdit={pathEdit}
        tune={tune}
      />
      <OpeningSteps scene={scene} steps={[['selectEveryNthAnchor']]} />
    </PathLabStage>
  );
}

const instrument = defineInstrument<PathLabState, Config>({
  name: 'Anchor selection',
  config,
  initialState: () => ({ scene: null }),
  tools: { tools: [{ id: 'select', label: 'Select', icon: icon('editing:select') }] },
  render: (ctx) => <AnchorSelectTrial ctx={ctx} />,
});

export function AnchorSelectLabDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Anchor selection along a path" instruments={[instrument]} />
    </div>
  );
}
