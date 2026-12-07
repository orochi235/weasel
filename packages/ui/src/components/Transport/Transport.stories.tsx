import type { ReactElement } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { useArgs } from '@weasel-js/forge/preview-api';
import { Transport, type TransportProps } from '@weasel-js/ui/components/Transport';
import st from './Transport.stories.module.css';

const meta: Meta<typeof Transport> = {
  title: 'ui/Transport',
  component: Transport,
  argTypes: {
    timeReadout: { control: 'inline-radio', options: ['absolute', 'elapsed'] },
  },
};
export default meta;

type Story = StoryObj<typeof Transport>;

/** Every control wired to the story's args, with nothing playing it: the scrub bar and
 *  reverse switch appear because their handlers are given. */
function Harness(
  { args, scrub = true, reverse = true }: { args: TransportProps; scrub?: boolean; reverse?: boolean },
): ReactElement {
  const [, updateArgs] = useArgs();
  return (
    <div className={st.frame}>
      <Transport
        {...args}
        onPlayingChange={(playing) => updateArgs({ playing })}
        onLoopChange={(loop) => updateArgs({ loop })}
        onRateChange={(rate) => updateArgs({ rate })}
        {...(scrub ? { onSeek: (playhead: number) => updateArgs({ playhead }) } : {})}
        {...(reverse ? { reverse: args.reverse ?? false, onReverseChange: (next: boolean) => updateArgs({ reverse: next }) } : {})}
      />
    </div>
  );
}

export const Full: Story = {
  args: { playing: false, loop: true, rate: 1, playhead: 4200, duration: 12000, reverse: false },
  render: (args) => <Harness args={args} />,
};
/** A span starting below zero, where the two readouts differ: `absolute` reads the playhead over
 *  the end time, `elapsed` the time since the start over the duration. */
export const PreRoll: Story = {
  args: { playing: false, loop: true, rate: 1, start: -1500, playhead: -1500, duration: 12000, timeReadout: 'absolute' },
  render: (args) => <Harness args={args} />,
};
export const PlayOnly: Story = {
  args: { playing: false, loop: true, rate: 1, playhead: 4200, duration: 12000 },
  render: (args) => <Harness args={args} scrub={false} reverse={false} />,
};
