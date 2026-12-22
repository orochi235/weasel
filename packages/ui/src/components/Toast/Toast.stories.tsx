import type { Meta, StoryObj } from '@weasel-js/forge';
import { useState } from 'react';
import { ToastRegion, createToastQueue, type ToastRegionProps } from '@weasel-js/ui/components/Toast';
import { Button } from '@weasel-js/ui/components/Button';
import st from './Toast.stories.module.css';

const meta: Meta<typeof ToastRegion> = {
  title: 'ui/Toast',
  component: ToastRegion,
};
export default meta;

type Story = StoryObj<typeof ToastRegion>;

/** The demo's buttons and region, with a fresh queue when none is supplied. */
function InteractiveDemo(args: ToastRegionProps) {
  const [fallbackQueue] = useState(createToastQueue);
  const queue = args.queue ?? fallbackQueue;
  return (
    <>
      <div className={st.buttons}>
        <Button onClick={() => queue.add('info', 'Heads up', { description: 'Neutral information.' })}>info</Button>
        <Button onClick={() => queue.add('success', 'Saved', { description: 'All changes stored.' })}>success</Button>
        <Button onClick={() => queue.add('warn', 'SVG import', { description: '3 unsupported elements skipped.' })}>warn</Button>
        <Button onClick={() => queue.add('danger', 'Export failed', { ttlMs: null, description: 'Sticky until dismissed.' })}>danger (sticky)</Button>
        <Button onClick={() => queue.add('info', 'Layer deleted', { action: { label: 'Undo', onPress: () => queue.add('success', 'Layer restored') } })}>with an action</Button>
        <Button variant="ghost" onClick={() => queue.add('info', 'Deduped', { id: 'dedupe-demo', description: 'Re-click: replaces, never stacks.' })}>deduped id</Button>
      </div>
      <ToastRegion refusals={false} {...args} queue={queue} />
    </>
  );
}

export const Interactive: Story = {
  render: (args) => <InteractiveDemo {...args} />,
};
