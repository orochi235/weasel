import type { Meta, StoryObj } from '@weasel-js/forge';
import { ZoomControl } from '@weasel-js/ui/components/ZoomControl';
import { useArgState } from '../../testing/argState';

const meta: Meta<typeof ZoomControl> = {
  title: 'ui/ZoomControl',
  component: ZoomControl,
  args: { zoom: 1, min: 0.1, max: 8 },
};
export default meta;

type Story = StoryObj<typeof ZoomControl>;

/** Drag the slider or type a percentage; 25, 50, 100, 200, and 400% are detents. */
export const Default: Story = {
  render: (args) => {
    const [zoom, setZoom] = useArgState(args.zoom);
    return <ZoomControl {...args} zoom={zoom} onZoomInput={setZoom} onZoomChange={setZoom} />;
  },
};

/** A wider range: the field holds "1600%". */
export const WideRange: Story = {
  args: { min: 0.05, max: 16 },
  render: Default.render,
};
