import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useElapsed } from '@weasel-js/react';
import {
  BRANCH_SYMBOLS, EffectChart, checkPipeline, compact, lanes, rack, shownPorts,
  type BranchChoice, type EffectLook, type EffectPipeline, type EffectRun, type EffectStageRun,
} from '@weasel-js/diagram/effect';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Select } from '@weasel-js/ui/components/Select';
import { DemoStage } from './DemoStage';
import { paint, radiusAt } from './effectChartPictures';

const image = (id: string, label?: string) => ({ id, type: 'image', ...(label ? { label } : {}) });

const GROUND = { color: '#0e151b' } as const;
const W = 820, H = 420;

/** A source blurred only at high quality, then composited under sunbeams
 *  through a mask, with an oscillator driving the blur radius. */
export const PIPELINE: EffectPipeline = {
  types: { number: { control: true } },
  stages: [
    { id: 'src', title: 'Source', kind: 'source', outputs: [image('out')] },
    { id: 'q', title: 'high quality?', kind: 'decision', inputs: [image('in')], outputs: [image('yes', 'yes'), image('no', 'no')] },
    { id: 'blur', title: 'Blur', inputs: [image('image'), { id: 'radius', type: 'number' }], outputs: [image('out')],
      params: [{ label: 'radius', value: '6.0 px' }] },
    { id: 'mix', title: 'Composite', inputs: [image('base'), image('over'), { id: 'mask', type: 'mask' }], outputs: [image('out')],
      params: [{ label: 'blend', value: 'screen' }] },
    { id: 'out', title: 'Out', kind: 'sink', inputs: [image('in')] },
    { id: 'osc', title: 'Oscillator', outputs: [{ id: 'value', type: 'number' }] },
    { id: 'beams', title: 'Sunbeams', outputs: [image('out')] },
    { id: 'cutout', title: 'Mask', outputs: [{ id: 'out', type: 'mask' }] },
  ],
  wires: [
    { from: { stage: 'src', port: 'out' }, to: { stage: 'q', port: 'in' } },
    { from: { stage: 'q', port: 'yes' }, to: { stage: 'blur', port: 'image' } },
    { from: { stage: 'q', port: 'no' }, to: { stage: 'mix', port: 'base' } },
    { from: { stage: 'blur', port: 'out' }, to: { stage: 'mix', port: 'base' } },
    { from: { stage: 'mix', port: 'out' }, to: { stage: 'out', port: 'in' } },
    { from: { stage: 'osc', port: 'value' }, to: { stage: 'blur', port: 'radius' } },
    { from: { stage: 'beams', port: 'out' }, to: { stage: 'mix', port: 'over' } },
    { from: { stage: 'cutout', port: 'out' }, to: { stage: 'mix', port: 'mask' } },
  ],
};

/** The oscillator's wire moved off its output and onto the mask's, which carries another type. */
const MISWIRED: EffectPipeline = {
  ...PIPELINE,
  wires: PIPELINE.wires.map((w) => (w.from.stage === 'osc' ? { ...w, from: { stage: 'cutout', port: 'out' } } : w)),
};

function Demo<TOptions>({ look, pipeline = PIPELINE, children }: {
  look?: EffectLook<TOptions>;
  pipeline?: EffectPipeline;
  children?: ReactNode;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="ckd-demo">
      <div className="ckd-row">
        {children}
        <span>picked: {picked ?? 'none'}</span>
      </div>
      <DemoStage width={W} height={H}>
        <EffectChart
          pipeline={pipeline}
          look={look}
          background={GROUND}
          selected={picked}
          onSelect={setPicked}
          className="ckd-canvas"
        />
      </DemoStage>
    </div>
  );
}

export function EffectChartDemo() {
  const [miswired, setMiswired] = useState(false);
  const pipeline = miswired ? MISWIRED : PIPELINE;
  return (
    <Demo pipeline={pipeline}>
      <Checkbox isSelected={miswired} onChange={setMiswired}>wire the mask to the radius</Checkbox>
      {checkPipeline(pipeline).map((p) => <span key={p.message} role="status">{p.message}</span>)}
    </Demo>
  );
}

/** Kept steady, so the chart lays out once. */
const SHOW_VALUES = { showValues: true };

/** The pipeline's run `t` seconds in: the oscillator swings the blur
 *  radius, and every two seconds the quality check flips, skipping the blur. */
export function runAt(t: number): EffectRun {
  const radius = radiusAt(t);
  const high = Math.floor(t / 2) % 2 === 0;
  return {
    stages: {
      src: { cost: 0.3, values: { out: '1920×1080' } },
      q: { cost: 0.01, taken: high ? 'yes' : 'no' },
      ...(high ? { blur: { cost: 1.5 + radius * 0.4, values: { out: `${radius.toFixed(1)} px` } } } : {}),
      osc: { cost: 0.02, values: { value: radius.toFixed(2) } },
      beams: { cost: 0.8, values: { out: 'rays' } },
      cutout: { cost: 0.1, values: { out: 'circle' } },
      mix: { cost: 1.1, values: { out: high ? 'soft' : 'sharp' } },
      out: {},
    },
  };
}

export function EffectChartRunDemo() {
  const t = useElapsed() / 1000;
  return (
    <DemoStage width={W} height={H}>
      <EffectChart
        pipeline={PIPELINE}
        run={runAt(t)}
        options={SHOW_VALUES}
        background={GROUND}
        className="ckd-canvas"
      />
    </DemoStage>
  );
}

const SHOW_PREVIEWS = { showPreviews: true, previewSize: { width: 64, height: 36 } };

/** `runAt(t)` with a picture on every slot the run reached, each drawn from what is wired into it.
 *  A decision shows a picture only on the output it took. */
function withPreviews(run: EffectRun, canvases: Map<string, OffscreenCanvas>, t: number): EffectRun {
  const slots = PIPELINE.stages.flatMap((stage) => {
    const ran = run.stages[stage.id];
    if (ran === undefined) return [];
    return shownPorts(stage)
      .filter((p) => ran.taken === undefined || p.id === ran.taken)
      .map((p) => `${stage.id}/${p.id}`);
  });
  const bitmaps = paint(canvases, SHOW_PREVIEWS.previewSize, slots, { t, high: run.stages.q?.taken === 'yes' });
  const stages = Object.fromEntries(Object.entries(run.stages).map(([id, ran]): [string, EffectStageRun] => {
    const previews = Object.fromEntries([...bitmaps].flatMap(([slot, bitmap]) => {
      const [stage, port] = slot.split('/') as [string, string];
      return stage === id ? [[port, bitmap]] : [];
    }));
    return [id, { ...ran, previews }];
  }));
  return { stages };
}

const closePreviews = (run: EffectRun) => {
  for (const ran of Object.values(run.stages)) for (const b of Object.values(ran.previews ?? {})) b.close();
};

/** `mint(t)`, run in an effect rather than during render: a render React discards (StrictMode's
 *  second, an interrupted one) would leave bitmaps nobody closes, and their backing is memory the
 *  garbage collector does not see. Each minted run is closed once a later one is shown, and on
 *  unmount. `null` until the first is minted. */
export function usePreviewRun(t: number, mint: (t: number) => EffectRun): EffectRun | null {
  const [run, setRun] = useState<EffectRun | null>(null);
  const minted = useRef(new Set<EffectRun>());
  useEffect(() => {
    const all = minted.current;
    return () => {
      for (const r of all) closePreviews(r);
      all.clear();
    };
  }, []);
  // Declared before the minting effect, so a run minted in this commit is not yet swept.
  useEffect(() => {
    for (const r of minted.current) if (r !== run) { closePreviews(r); minted.current.delete(r); }
  }, [run]);
  useEffect(() => {
    const r = mint(t);
    minted.current.add(r);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hands over the bitmaps this effect mints
    setRun(r);
  }, [t, mint]);
  return run;
}

export function EffectChartPreviewDemo() {
  const [canvases] = useState(() => new Map<string, OffscreenCanvas>());
  const t = useElapsed() / 1000;
  const mint = useCallback((at: number) => withPreviews(runAt(at), canvases, at), [canvases]);
  const run = usePreviewRun(t, mint);
  return (
    <DemoStage width={W} height={H}>
      <EffectChart
        pipeline={PIPELINE}
        run={run ?? runAt(t)}
        options={SHOW_PREVIEWS}
        background={GROUND}
        className="ckd-canvas"
      />
    </DemoStage>
  );
}

export function EffectChartRackDemo() {
  return <Demo look={rack} />;
}

export function EffectChartLanesDemo() {
  return <Demo look={lanes} />;
}

export function EffectChartCompactDemo() {
  return <Demo look={compact} />;
}

const level = (id: string) => ({ id, type: 'audio' });

/** A level split three ways, and a gate a control value opens. */
const BRANCHES: EffectPipeline = {
  types: { gate: { control: true } },
  stages: [
    { id: 'in', title: 'Input', kind: 'source', outputs: [level('out')] },
    { id: 'band', title: 'Loudness', kind: 'decision', inputs: [level('in')],
      outputs: [level('quiet'), level('mid'), level('loud')], split: { input: 'in', at: [-30, -12] } },
    { id: 'boost', title: 'Boost', inputs: [level('in')], outputs: [level('out')] },
    { id: 'keep', title: 'Keep', inputs: [level('in')], outputs: [level('out')] },
    { id: 'limit', title: 'Limit', inputs: [level('in')], outputs: [level('out')] },
    { id: 'key', title: 'Sidechain', outputs: [{ id: 'open', type: 'gate' }] },
    { id: 'gate', title: 'open?', kind: 'decision', inputs: [level('in'), { id: 'when', type: 'gate' }],
      outputs: [level('yes'), level('no')] },
    { id: 'out', title: 'Output', kind: 'sink', inputs: [level('in')] },
  ],
  wires: [
    { from: { stage: 'in', port: 'out' }, to: { stage: 'band', port: 'in' } },
    { from: { stage: 'band', port: 'quiet' }, to: { stage: 'boost', port: 'in' } },
    { from: { stage: 'band', port: 'mid' }, to: { stage: 'keep', port: 'in' } },
    { from: { stage: 'band', port: 'loud' }, to: { stage: 'limit', port: 'in' } },
    { from: { stage: 'keep', port: 'out' }, to: { stage: 'gate', port: 'in' } },
    { from: { stage: 'key', port: 'open' }, to: { stage: 'gate', port: 'when' } },
    { from: { stage: 'gate', port: 'yes' }, to: { stage: 'out', port: 'in' } },
  ],
};

const CHOICES = ['auto', ...Object.keys(BRANCH_SYMBOLS)] as BranchChoice[];

export function EffectChartBranchDemo() {
  const [branch, setBranch] = useState<BranchChoice>('crossover');
  const options = useMemo(() => ({ branch }), [branch]);
  return (
    <div className="ckd-demo">
      <Select
        label="branch symbol"
        orientation="row"
        width="fit"
        options={CHOICES.map((c) => ({ value: c, label: c }))}
        selectedKey={branch}
        onSelectionChange={(next) => next !== null && setBranch(next)}
      />
      <DemoStage width={W} height={H}>
        <EffectChart
          pipeline={BRANCHES}
          options={options}
          background={GROUND}
          className="ckd-canvas"
        />
      </DemoStage>
    </div>
  );
}
