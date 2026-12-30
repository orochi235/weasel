import { useState } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import type { PrefGroup, PrefLayer } from '@weasel-js/prefs';
import { usePrefsState, usePrefsStore } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { PrefsForm, type PrefsLayout } from '@weasel-js/ui/components/Prefs';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';

const RUNS: PrefGroup = {
  name: 'Runs',
  children: {
    limit: { kind: 'number', name: 'Limit', description: 'Runs at once.', default: 1, min: 1 },
    passes: { kind: 'number', name: 'Passes', description: 'Passes in a run.', default: 5, min: 1 },
    price: { kind: 'number', name: 'Price', description: 'The most a run may cost.', default: 1, min: 0, step: 0.5 },
    max: { kind: 'number', name: 'Max', description: 'The most a night may cost.', default: 100, min: 0 },
    notify: { kind: 'boolean', name: 'Notify me', description: 'When a run ends. Each person’s own.', default: false, layers: ['user'] },
  },
};

const holding = (held: Record<string, unknown>) => createMemoryAdapter(new Map(Object.entries(held)));

const layers = (): PrefLayer[] => [
  { name: 'project', label: 'Project', canLock: true, storage: holding({ price: 3, max: 40, $locks: ['max'] }) },
  { name: 'user', label: 'User', storage: holding({ limit: 4, price: 1.5 }) },
  { name: 'shipped', label: 'Shipped', values: { limit: 2, passes: 10 } },
];
const SWITCH = [{ value: 'project', label: 'Project' }, { value: 'user', label: 'User' }];

interface LayersFormProps {
  /** The layer the form opens on. */
  layer: string;
  layout: PrefsLayout;
  width: number;
}

/** An app whose settings a project shares and each person may set: its own switch between the two, and the form. */
function LayersForm({ layer: first, layout, width }: LayersFormProps) {
  const [opened] = useState(layers);
  const store = usePrefsStore(RUNS, { layers: opened, writes: 'user' });
  const [layer, setLayer] = useState(first);
  const { form } = usePrefsState(store, { layer });
  return (
    <div style={{ width, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12 }}>
      <div style={{ display: 'grid', inlineSize: 240 }}>
        <SegmentedBar aria-label="Settings of" items={SWITCH} value={layer} onChange={(next) => setLayer(next ?? 'user')} />
      </div>
      <PrefsForm layout={layout} {...form} onLayerChange={setLayer} />
    </div>
  );
}

const meta: Meta<typeof LayersForm> = {
  title: 'ui/Prefs',
  component: LayersForm,
  args: { layer: 'user', layout: 'list', width: 520 },
};
export default meta;

type Story = StoryObj<typeof LayersForm>;

/** One set of settings a project and a person both hold, open on the person's: one of their own, one the app ships, one
 *  the project's value hides, one the project locks, and one only a person may hold. */
export const ProjectAndUser: Story = {};
