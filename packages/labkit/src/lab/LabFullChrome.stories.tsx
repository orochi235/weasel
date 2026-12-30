import type { Meta, StoryObj } from '@weasel-js/forge';
import {
  defineInstrument,
  Lab,
  LabStoreContext,
  TrialIdContext,
  useLabContext,
  usePresentation,
} from '@weasel-js/labkit';
import { useContext, useEffect, useRef } from 'react';
import { f } from '../config/builder';
import type { Instrument, RenderContext } from '../instrument/types';
import type { JobEvent } from '../job/types';

interface ScanConfig {
  gain: number;
  integrationMs: number;
  source: string;
  channel: string;
  traceColor: string;
  autoBaseline: boolean;
}

/** A reading, at the sweep frame it was taken in. */
interface Sample {
  frame: number;
  value: number;
}

/** What a palette drop places: a peak marker's line, a baseline point, or an integration window's span. */
interface Mark {
  kind: 'peak' | 'baseline' | 'window';
  x: number;
  y: number;
}

interface ScanState {
  samples: Sample[];
  marks: Mark[];
  /** Whether the story's opening marks are in: a cloned trial copies them, and this, so it seeds none again. */
  seeded: boolean;
}

/** How wide an integration window opens, in world units. */
const WINDOW_WIDTH = 30;

const MARK_KINDS: readonly Mark['kind'][] = ['peak', 'baseline', 'window'];
const markKindOf = (id: string): Mark['kind'] => MARK_KINDS.find((k) => k === id) ?? 'peak';

const PLOT = { width: 240, height: 120 };

function scanSchema(traceColor: string, integrationMs: number) {
  return f.schema({
    gain: f.number(1.4).range(0.1, 4).step(0.1),
    integrationMs: f
      .number(integrationMs)
      .range(10, 2000)
      .step(10)
      .input()
      .label('Integration (ms)'),
    source: f.enum('deuterium', [
      { value: 'deuterium', label: 'Deuterium' },
      { value: 'tungsten', label: 'Tungsten' },
      { value: 'xenon', label: 'Xenon flash' },
    ]),
    channel: f.string('CH-1').maxLength(12),
    traceColor: f.color(traceColor).label('Trace'),
    autoBaseline: f.boolean(true).label('Auto baseline'),
  });
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });
}

interface SweepSpec {
  count: number;
  /** Frame indices that report a `failed` event instead of a sample. */
  dropped?: number[];
  /** Frame index at which the whole run throws, and what it throws. */
  faultAt?: number;
  fault?: string;
}

function sampleValue(frame: number, source: string): number {
  switch (source) {
    case 'tungsten':
      return Math.cos(frame * 0.3) * 25 + 50;
    case 'xenon':
      return frame % 3 === 0 ? 98 : 28;
    default:
      return Math.sin(frame * 0.55) * 42 + 58;
  }
}

async function* sweep(
  spec: SweepSpec,
  { integrationMs, source }: ScanConfig,
  signal: AbortSignal,
): AsyncGenerator<JobEvent<Sample>> {
  yield { kind: 'total', total: spec.count };
  for (let i = 0; i < spec.count; i++) {
    await wait(integrationMs, signal);
    if (signal.aborted) return;
    if (i === spec.faultAt) throw new Error(spec.fault ?? 'Sweep failed');
    if (spec.dropped?.includes(i)) {
      yield { kind: 'failed', index: i, error: `Frame ${i}: detector saturated` };
      continue;
    }
    yield { kind: 'item', item: { frame: i, value: sampleValue(i, source) } };
  }
}

function SeedMarks({ ctx }: { ctx: RenderContext<ScanState, ScanConfig> }) {
  const store = useContext(LabStoreContext)?.store;
  const trialId = useContext(TrialIdContext);
  const { setState } = ctx;
  useEffect(() => {
    if (!store || trialId === null) return;
    const lab = store.getState();
    const state = lab.trials.find(({ id }) => id === trialId)?.state as ScanState | undefined;
    if (!state || state.seeded) return;
    // Undo restores a snapshot with the flag already set, and duplication copies that flag.
    lab.updateTrialState(trialId, { ...state, seeded: true });
    setState((prev) => ({
      ...prev,
      marks: [...prev.marks, { kind: 'peak', x: 64, y: 0 }, { kind: 'peak', x: 152, y: 0 }],
    }));
  }, [setState, store, trialId]);
  return null;
}

function scanInstrument(
  name: string,
  traceColor: string,
  integrationMs: number,
  spec: SweepSpec,
): Instrument<ScanState, ScanConfig, Sample> {
  return defineInstrument<ScanState, ScanConfig, Sample>({
    name,
    config: scanSchema(traceColor, integrationMs),
    initialState: () => ({ samples: [], marks: [], seeded: false }),
    render: (ctx) => <SeedMarks ctx={ctx} />,
    canvas: {
      initialView: { zoom: 1, pan: { x: 24, y: 24 } },
      rulers: true,
      layers: [
        {
          id: 'grid',
          draw: (c, { config, zoom }) => {
            c.strokeStyle = '#8894a8';
            c.globalAlpha = 0.3;
            c.lineWidth = 1 / zoom;
            for (let x = 0; x <= PLOT.width; x += 20) {
              c.beginPath();
              c.moveTo(x, 0);
              c.lineTo(x, PLOT.height);
              c.stroke();
            }
            for (let y = 0; y <= PLOT.height; y += 20) {
              c.beginPath();
              c.moveTo(0, y);
              c.lineTo(PLOT.width, y);
              c.stroke();
            }
            c.globalAlpha = 1;
            c.fillStyle = c.strokeStyle;
            c.fillText(config.channel, 4, 12);
          },
        },
        {
          id: 'trace',
          draw: (c, { state, config, zoom }) => {
            if (state.samples.length === 0) return;
            const baseline = config.autoBaseline
              ? Math.min(...state.samples.map(({ value }) => value))
              : 0;
            c.strokeStyle = config.traceColor;
            c.lineWidth = 2 / zoom;
            c.beginPath();
            state.samples.forEach(({ frame, value }, i) => {
              const x = frame * 10;
              const y = PLOT.height - Math.min(PLOT.height, (value - baseline) * config.gain * 0.7);
              if (i === 0) c.moveTo(x, y);
              else c.lineTo(x, y);
            });
            c.stroke();
          },
        },
        {
          id: 'marks',
          draw: (c, { state, zoom }) => {
            c.strokeStyle = '#f08c00';
            c.fillStyle = '#f08c00';
            c.lineWidth = 1 / zoom;
            for (const { kind, x, y } of state.marks) {
              if (kind === 'window') {
                c.globalAlpha = 0.2;
                c.fillRect(x - WINDOW_WIDTH / 2, 0, WINDOW_WIDTH, PLOT.height);
                c.globalAlpha = 1;
                c.strokeRect(x - WINDOW_WIDTH / 2, 0, WINDOW_WIDTH, PLOT.height);
              } else if (kind === 'baseline') {
                c.beginPath();
                c.arc(x, y, 4 / zoom, 0, Math.PI * 2);
                c.fill();
              } else {
                c.beginPath();
                c.moveTo(x, 0);
                c.lineTo(x, PLOT.height);
                c.stroke();
              }
            }
          },
        },
      ],
    },
    layers: {
      ids: [
        { id: 'grid', label: 'Grid', alwaysOn: true },
        { id: 'trace', label: 'Trace' },
        { id: 'marks', label: 'Marks' },
      ],
    },
    dragDrop: {
      palette: [
        { id: 'peak', label: 'Peak marker' },
        { id: 'baseline', label: 'Baseline point' },
        { id: 'window', label: 'Integration window' },
      ],
      onDrop: (worldPos, item, state) => ({
        ...state,
        marks: [...state.marks, { kind: markKindOf(item.id), x: worldPos.x, y: worldPos.y }],
      }),
    },
    undo: { snapshotOn: ['state.change', 'canvas.itemAdded', 'guides.change'], maxDepth: 20 },
    job: {
      auto: true,
      key: ({ integrationMs, source }) => [integrationMs, source],
      run: ({ config, signal }) => sweep(spec, config, signal),
      onItem: (item, state) => ({ ...state, samples: [...state.samples, item] }),
      begin: (state) => ({ ...state, samples: [] }),
    },
  });
}

const spectrometer = scanInstrument('Spectrometer', '#5ad1ff', 1200, { count: 24 });
const beamProfile = scanInstrument('Beam profile', '#ffd166', 900, {
  count: 12,
  dropped: [4, 9],
});
const thermalDrift = scanInstrument('Thermal drift', '#ff8fa3', 800, {
  count: 8,
  faultAt: 3,
  fault: 'Sensor bus timeout on channel 2',
});

/** Opens the other two trials and saves one snapshot per trial, so every
 *  toolbar shows its Load control and the header's Select has somewhere to
 *  add to. */
function SeedTrials() {
  const lab = useLabContext();
  const { active: presenting } = usePresentation();
  const opened = useRef(false);
  const saved = useRef(false);
  useEffect(() => {
    if (presenting) return;
    if (!opened.current) {
      opened.current = true;
      lab.addTrial('Beam profile');
      lab.addTrial('Thermal drift');
      return;
    }
    if (!saved.current && lab.trials.length === 3) {
      saved.current = true;
      for (const trial of lab.trials) lab.saveSnapshot(trial.id, 'Baseline');
    }
  }, [lab, presenting]);
  return null;
}

const runLog = defineInstrument<{ lines: string[] }, Record<string, never>>({
  name: 'Run log',
  undo: false,
  initialState: () => ({
    lines: ['09:04 lamp warm', '09:06 slit 50 µm', '09:12 calibrated', '09:14 sweep armed'],
  }),
  render: ({ state }) => (
    <div className="lk-run-log">
      {state.lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  ),
});

const meta: Meta<typeof Lab> = {
  title: 'labkit/Lab/FullChrome',
  component: Lab,
  tags: ['gallery'],
  parameters: { layout: 'fullscreen' },
};
export default meta;

type Story = StoryObj<typeof Lab>;

/** Every chrome surface a lab renders, on screen at once: three instruments so
 *  the header offers its Select, three trials each carrying a title bar, the
 *  full toolbar, a control panel with one of every field type, the palette and
 *  layer list, and a status bar with a running job. Starts in dark, where the
 *  `nebula` backdrop paints. */
export const AllChrome: Story = {
  args: {
    instruments: [spectrometer, beamProfile, thermalDrift],
    opening: ['Spectrometer'],
    title: 'Optics bench',
    mode: 'dark',
    nebula: ['#3b5bdb', '#7048e8', '#0ca678'],
    children: (
      <>
        <SeedTrials />
        <span className="lk-run-tag">Run 42 · bench 3</span>
      </>
    ),
  },
};

/** Undocking, in both targets. `Notes` declares `undockAs: 'floating'`, so its
 *  tear-out control sends it to the layer above the grid; every other section
 *  defaults to a tile and joins the tiling as a peer of the trials. */
export const UndockablePanels: Story = {
  args: {
    ...AllChrome.args,
    chrome: [
      {
        id: 'notes',
        region: 'sidebar',
        item: {
          title: 'Notes',
          undockAs: 'floating',
          body: <p className="lk-run-tag">Undock me — I float.</p>,
        },
      },
    ],
  },
};

/** The chrome the other story cannot show at the same time: one instrument, so
 *  the header is an Add trial button; one trial, so Close is disabled; no
 *  config schema, canvas, undo or job, so the sidebar falls back to its
 *  placeholder and the toolbar keeps only what is left. */
export const SingleInstrument: Story = {
  args: {
    instruments: [runLog],
    opening: ['Run log'],
    title: 'Run log',
  },
};

/** The shell footer, through `<Lab footer>`. Chrome inside a trial is a
 *  contribution instead; see `labkit/Chrome/Regions`. */
export const WithFooter: Story = {
  args: {
    instruments: [spectrometer, beamProfile],
    opening: ['Spectrometer'],
    title: 'With footer',
    mode: 'dark',
    footer: <span className="lk-run-tag">Footer — reached through LabProps.footer</span>,
  },
};

/** The lab's own chrome, through `<Lab labChrome>`: a sidebar section, an aside section and a footer readout,
 *  beside the lab rather than in each trial the way `chrome` puts them. */
export const LabSidebarAsideAndFooter: Story = {
  args: {
    instruments: [spectrometer, beamProfile],
    opening: ['Spectrometer'],
    title: 'Lab chrome',
    labChrome: [
      {
        id: 'bench',
        region: 'sidebar',
        item: { title: 'Bench', body: <p className="lk-run-tag">Bench 3, run 42.</p> },
      },
      {
        id: 'notes',
        region: 'aside',
        item: { title: 'Notes', body: <p className="lk-run-tag">Aligned at 09:40.</p> },
      },
      { id: 'status', region: 'footer', item: { text: 'Idle' } },
    ],
  },
};
