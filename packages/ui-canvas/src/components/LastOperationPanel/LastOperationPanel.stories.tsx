import { useState } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { useLastOperation } from '@weasel-js/routing/react';
import type { LastOperation, LastOperationStore } from '@weasel-js/routing';
import { pref } from '@weasel-js/prefs';
import { LastOperationPanel, type LastOperationPanelProps } from '@weasel-js/ui-canvas/components/LastOperationPanel';
import { Button } from '@weasel-js/ui/components/Button';

const meta: Meta<typeof LastOperationPanel> = {
  title: 'ui-canvas/LastOperationPanel',
  component: LastOperationPanel,
};
export default meta;

type Story = StoryObj<typeof LastOperationPanel>;

const RESAMPLE: LastOperation = {
  runId: 1,
  id: 'resamplePath',
  label: 'Resample',
  schema: pref.group('Resample', {
    count: pref.number('Anchors', 12, { min: 0, max: 200, step: 1 }),
    keepCorners: pref.boolean('Keep corners', true),
    tolerance: pref.number('Tolerance', 0.5, { min: 0.05, max: 5, step: 0.05, control: 'slider' }),
  }),
  values: { count: 12, keepCorners: true, tolerance: 0.5 },
};

function makeStoryStore(): LastOperationStore & { rerun(): void } {
  let op: LastOperation | null = RESAMPLE;
  let runId = 1;
  const listeners = new Set<() => void>();
  const publish = (next: LastOperation | null) => {
    op = next;
    for (const listener of listeners) listener();
  };
  return {
    get: () => op,
    subscribe: (listener) => {
      const notify = () => listener();
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    adjust: (patch) => {
      if (!op) return false;
      publish({ ...op, values: { ...op.values, ...patch } });
      return true;
    },
    dismiss: () => publish(null),
    rerun: () => publish({ ...RESAMPLE, runId: ++runId }),
  };
}

/** The panel after Resample: each change of a field is an adjustment of the command just run. The close button
 *  dismisses it, and the button below brings it back. */
export const AfterACommand: Story = {
  args: { closeLabel: 'Close' },
  render: function AfterACommandStory(args: LastOperationPanelProps) {
    const [store] = useState(makeStoryStore);
    const op = useLastOperation(store);
    return (
      <>
        <LastOperationPanel {...args} store={store} />
        {op === null && <Button size="sm" onClick={() => store.rerun()}>Run Resample again</Button>}
      </>
    );
  },
};
