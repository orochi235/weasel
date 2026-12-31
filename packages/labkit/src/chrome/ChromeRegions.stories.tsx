import type { Meta, StoryObj } from '@weasel-js/forge';
import { Lab } from '@weasel-js/labkit';
import { ActionDisabledReason } from '@weasel-js/routing';
import { useCommand } from '@weasel-js/routing/react';
import { f } from '../config/builder';
import { icon } from '../icons.gen';
import type { Instrument } from '../instrument/types';

interface DemoConfig extends Record<string, unknown> {
  radius: number;
  filled: boolean;
}

interface DemoState extends Record<string, unknown> {
  spokes: number;
}

const config = f.schema({
  radius: f.number(60).range(10, 120).step(1),
  filled: f.boolean(true),
});

const TOOLS = [
  { id: 'draw', label: 'Draw', icon: icon('core:pencil'), shortcut: { key: 'D' } },
  { id: 'pan', label: 'Pan', icon: icon('core:hand'), shortcut: { key: 'H' } },
  { id: 'measure', label: 'Measure', icon: icon('ui:crosshair'), shortcut: { key: 'M' } },
];

/** One tool's key, heard while focus is in this trial: the rail only shows a tool's `shortcut`, and the
 *  instrument owns its keymap. */
function ToolKey({
  trialId,
  tool,
  select,
}: {
  trialId: string;
  tool: (typeof TOOLS)[number];
  select: (id: string) => void;
}) {
  useCommand(`every-region.${trialId}.${tool.id}`, tool.label, () => select(tool.id), {
    keys: { kind: 'key', key: tool.shortcut.key.toLowerCase() },
    enabled: () =>
      document.activeElement?.closest('[data-trial-id]')?.getAttribute('data-trial-id') === trialId
        ? true
        : ActionDisabledReason.NotApplicable,
  });
  return null;
}

/** Declares every capability that contributes chrome, so all six trial
 *  regions render at once. */
const FullInstrument: Instrument<DemoState, DemoConfig> = {
  name: 'Every Region',
  config,
  initialState: () => ({ spokes: 7 }),
  undo: {},
  layers: { ids: ['wheel'] },
  tools: { tools: TOOLS },
  canvas: {
    layers: [
      {
        id: 'wheel',
        draw: (ctx, { state, config }) => {
          ctx.strokeStyle = '#8ab';
          ctx.fillStyle = 'rgba(136, 170, 187, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(160, 120, config.radius, 0, Math.PI * 2);
          if (config.filled) ctx.fill();
          ctx.stroke();
          for (let i = 0; i < state.spokes; i++) {
            const a = (i / state.spokes) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(160, 120);
            ctx.lineTo(160 + Math.cos(a) * config.radius, 120 + Math.sin(a) * config.radius);
            ctx.stroke();
          }
        },
      },
    ],
  },
  render: ({ trial }) => (
    <>
      {TOOLS.map((t) => (
        <ToolKey key={t.id} trialId={trial.id} tool={t} select={trial.setActiveTool} />
      ))}
      <div className="lk-region-demo-readout">tool: {trial.activeToolId ?? 'none'}</div>
    </>
  ),
};

const meta: Meta<typeof Lab> = {
  title: 'labkit/Chrome/Regions',
  component: Lab,
  parameters: { layout: 'fullscreen' },
};
export default meta;

type Story = StoryObj<typeof Lab>;

export const EveryRegion: Story = {
  tags: ['gallery'],
  args: {
    instruments: [FullInstrument],
    opening: ['Every Region'],
    title: 'Chrome Regions',
  },
};

/** A consumer dropping a built-in and adding its own in its place: the title bar's snapshot button, relabeled.
 *  The replacement takes an id of its own, since an id a built-in holds is taken before `suppress` applies. */
export const SuppressedAndReplaced: Story = {
  args: {
    instruments: [FullInstrument],
    opening: ['Every Region'],
    title: 'Suppress + Replace',
    suppress: ['snapshot'],
    chrome: [
      {
        id: 'save-snapshot',
        region: 'titlebar',
        end: true,
        item: {
          icon: icon('ui:snapshot'),
          label: 'Save state',
          showLabel: true,
          onActivate: (ctx) => ctx.saveSnapshot(),
        },
      },
    ],
  },
};

const SUBJECTS = ['Ash', 'Birch', 'Cedar'];

/** A trial titled by its subject rather than its instrument, with the leading
 *  end of the title bar carrying the control that renames it — and the
 *  snapshot built-in re-declared into the toolbar, which needs the context
 *  `onActivate` is handed. */
export const SubjectTitleAndLead: Story = {
  args: {
    instruments: [FullInstrument],
    opening: ['Every Region'],
    title: 'Title Bar Lead',
    suppress: ['snapshot'],
    chrome: [
      {
        id: 'subject',
        region: 'titlebar',
        item: {
          icon: icon('core:pencil'),
          label: 'Next subject',
          onActivate: (ctx) => {
            const i = SUBJECTS.indexOf(ctx.title);
            ctx.setTitle(SUBJECTS[(i + 1) % SUBJECTS.length]);
          },
        },
      },
      {
        id: 'snapshot-in-toolbar',
        region: 'toolbar',
        group: 'trial',
        item: {
          icon: icon('ui:snapshot'),
          label: 'Snapshot',
          showLabel: true,
          onActivate: (ctx) => ctx.saveSnapshot(),
        },
      },
    ],
  },
};
