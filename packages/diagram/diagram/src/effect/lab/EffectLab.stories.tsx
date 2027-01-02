import { useElementSize } from '@weasel-js/routing/react';
import { registerCanvasFont } from '@weasel-js/font';
import { f, meta, story } from '@weasel-js/forge';
import { getOwn } from '@weasel-js/registry';
import { useMemo, useRef, useState } from 'react';
import type { EffectProblem, NodeGraphOptions, RackOptions, CompactOptions, LanesOptions } from '@weasel-js/diagram/effect';
import { EffectChart, EFFECT_LOOKS, BRANCH_SYMBOLS, type BranchChoice } from '@weasel-js/diagram/effect';
import { SAMPLES } from './samples';
import s from './EffectLab.stories.module.css';

registerCanvasFont('sans-serif');

const GROUND = { color: '#0e151b' } as const;

export default meta({ title: 'diagram/EffectChart', layout: 'fullscreen', tags: ['lab'] });

interface LabConfig {
  sample: string;
  look: keyof typeof EFFECT_LOOKS;
  branch: BranchChoice;
  showParams: boolean;
  nodeGap: number;
  rankGap: number;
  router: NonNullable<NodeGraphOptions['router']>;
  side: NonNullable<RackOptions['side']>;
  collapseSkips: boolean;
}

type LookName = keyof typeof EFFECT_LOOKS;
type LookControl = Exclude<keyof LabConfig, 'sample' | 'look'>;

const NODE_GRAPH_READS: readonly (LookControl & keyof NodeGraphOptions)[] = ['branch', 'showParams', 'nodeGap', 'rankGap', 'router'];
const RACK_READS: readonly (LookControl & keyof RackOptions)[] = ['branch', 'showParams', 'nodeGap', 'rankGap', 'side', 'collapseSkips'];
const LANES_READS: readonly (LookControl & keyof LanesOptions)[] = ['branch', 'showParams', 'rankGap', 'router'];
const COMPACT_READS: readonly (LookControl & keyof CompactOptions)[] = ['branch', 'nodeGap', 'rankGap', 'router'];

/** The lab's controls each look reads; the rest are hidden while it is picked. */
const READS: Readonly<Record<LookName, readonly LookControl[]>> = {
  nodeGraph: NODE_GRAPH_READS,
  rack: RACK_READS,
  lanes: LANES_READS,
  compact: COMPACT_READS,
};

const readBy = (control: LookControl) => (c: Record<string, unknown>): boolean =>
  typeof c.look === 'string' && (getOwn(READS, c.look)?.includes(control) ?? false);

function LabView({ config }: { config: LabConfig }) {
  const [problems, setProblems] = useState<readonly EffectProblem[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  // A pick belongs to the sample it was made in: a new sample starts with none.
  const [pickedIn, setPickedIn] = useState(config.sample);
  if (pickedIn !== config.sample) {
    setPickedIn(config.sample);
    setPicked(null);
  }
  const onSelect = setPicked;
  // Every look takes one bag; each reads the keys it knows.
  const options = useMemo((): NodeGraphOptions & RackOptions & LanesOptions & CompactOptions => ({
    branch: config.branch,
    showParams: config.showParams,
    nodeGap: config.nodeGap,
    rankGap: config.rankGap,
    router: config.router,
    side: config.side,
    collapseSkips: config.collapseSkips,
  }), [config.branch, config.showParams, config.nodeGap, config.rankGap, config.router, config.side, config.collapseSkips]);
  const boxRef = useRef<HTMLDivElement>(null);
  const box = useElementSize(boxRef);
  const width = Math.round(box.width);
  const height = Math.round(box.height);
  const look = EFFECT_LOOKS[config.look];
  return (
    <div className={s.lab}>
      <div ref={boxRef} className={s.chart}>
        {width > 0 && height > 0 && (
          <div className={s.canvas}>
            <EffectChart
              pipeline={SAMPLES[config.sample]!}
              look={look}
              options={options}
              width={width}
              height={height}
              background={GROUND}
              selected={picked}
              onSelect={onSelect}
              onProblems={setProblems}
            />
          </div>
        )}
      </div>
      <div>
        <div className={s.status}>picked: {picked ?? 'none'}</div>
        <ul className={s.problems} aria-label="Problems">
          {problems.map((p, i) => <li key={i}>{p.message}</li>)}
        </ul>
      </div>
    </div>
  );
}

export const Lab = story({
  config: f.schema({
    sample: f.enum('skip', Object.keys(SAMPLES)).label('Pipeline'),
    look: f.enum('nodeGraph', Object.keys(EFFECT_LOOKS)).radio().label('Look'),
    branch: f.enum('auto', ['auto', ...Object.keys(BRANCH_SYMBOLS)]).label('Branch symbol').showIf(readBy('branch')),
    showParams: f.boolean(true).label('Show params').showIf(readBy('showParams')),
    nodeGap: f.number(32).range(8, 96).step(4).label('Node gap').showIf(readBy('nodeGap')),
    rankGap: f.number(72).range(24, 200).step(4).label('Rank gap').showIf(readBy('rankGap')),
    router: f.enum('bezier', ['bezier', 'orthogonal', 'straight']).label('Router').showIf(readBy('router')),
    side: f.enum('below', ['below', 'above']).radio().label('Side inputs').showIf(readBy('side')),
    collapseSkips: f.boolean(true).label('Collapse skip-ahead decisions').showIf(readBy('collapseSkips')),
  }),
  render: ({ config }) => <LabView config={config as LabConfig} />,
});
