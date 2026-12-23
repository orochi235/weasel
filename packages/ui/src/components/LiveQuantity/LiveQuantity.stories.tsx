import type { Meta, StoryObj } from '@weasel-js/forge';
import type { Reading } from '@weasel-js/clock';
import { bytes, duration, relative } from '@weasel-js/quantity';
import { LiveQuantity, type LiveQuantityProps } from '@weasel-js/ui/components/LiveQuantity';
import { after } from '@weasel-js/registry';
import { useEffect, useMemo, useState } from 'react';

/** `reading` taken as of the moment the story opens, so each starts where its description says. */
function useFromOpening(reading: Reading): Reading {
  const [at] = useState(() => performance.now());
  return useMemo(() => ({ ...reading, at }), [reading, at]);
}

function FromOpening(props: LiveQuantityProps) {
  return <LiveQuantity {...props} reading={useFromOpening(props.reading)} />;
}

/** A reading runs on at its rate until the next one, so the countdown's owner ends it with one standing at zero. */
function ToZero(props: LiveQuantityProps) {
  const running = useFromOpening(props.reading);
  const [ended, setEnded] = useState<Reading | null>(null);
  useEffect(() => {
    const { value, at, rate } = running;
    const end = rate < 0 ? at + value / -rate : Infinity;
    return after(Math.max(0, end - performance.now()), () => setEnded(running));
  }, [running]);
  const reading = useMemo(() => (ended === running ? { ...running, value: 0, rate: 0 } : running), [ended, running]);
  return <LiveQuantity {...props} reading={reading} />;
}

const meta: Meta<typeof LiveQuantity> = {
  title: 'ui/LiveQuantity',
  component: LiveQuantity,
  render: (args, { id }) => <FromOpening key={id} {...args} />,
};
export default meta;
type Story = StoryObj<typeof LiveQuantity>;

const at = 0;
const perSecond = 1 / 1000;

/** An elapsed time measured at 59 minutes 50 seconds, counting on: it widens at the hour and keeps that width after. */
export const Elapsed: Story = { args: { reading: { value: 3590, at, rate: perSecond }, display: duration() } };

/** A countdown from a minute, which stops at zero. */
export const Countdown: Story = {
  args: { reading: { value: 60, at, rate: -perSecond }, display: duration() },
  render: (args, { id }) => <ToZero key={id} {...args} />,
};

/** A download at 2.5 MB a second. */
export const Bytes: Story = { args: { reading: { value: 1_200_000, at, rate: 2500 }, display: bytes() } };

/** Something that happened 58 seconds ago: it turns `1 min. ago` in two seconds, then wakes once a minute. */
export const Ago: Story = { args: { reading: { value: -58, at, rate: -perSecond }, display: relative() } };

/** Paused: drawn once, never woken. */
export const Paused: Story = { args: { reading: { value: 75, at, rate: 0 }, display: duration() } };
