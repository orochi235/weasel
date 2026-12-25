import type { Meta, StoryObj } from '@weasel-js/forge';
import { Lab } from '@weasel-js/labkit';
import type { Instrument } from '../instrument/types';
import '../frames.stories.less';

const stub: Instrument = {
  name: 'Stub',
  initialState: () => ({}),
  render: () => <div className="lk-stub-display">stub experiment area</div>,
};

/** One trial in a real lab, so its chrome's Clone, Reset and Snapshot act: Clone opens a second trial. */
function TrialStory() {
  return (
    <div className="lk-story-h500">
      <Lab instruments={[stub]} />
    </div>
  );
}

const meta: Meta<typeof TrialStory> = {
  title: 'labkit/Trial/Trial',
  component: TrialStory,
  parameters: { layout: 'fullscreen' },
};
export default meta;

type Story = StoryObj<typeof TrialStory>;

export const Default: Story = {};
