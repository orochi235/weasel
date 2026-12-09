import { useEffect, useRef, useState, type ReactElement } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { type Track, type TimelineHandle } from '@weasel-js/animator';
import { useAnimator } from '@weasel-js/animator/react';
import { Timeline, type TimelineProps, AnimatedTimeline } from '@weasel-js/ui/components/Timeline';
import st from './Timeline.stories.module.css';

const meta: Meta<typeof Timeline> = {
  title: 'ui/Timeline',
  component: Timeline,
};
export default meta;

type Story = StoryObj<typeof Timeline>;

/** A story arg the story can change, set again whenever the control changes the arg itself. */
function useArg<T>(arg: T): [T, (next: T) => void] {
  const [held, setHeld] = useState({ arg, value: arg });
  if (held.arg !== arg) setHeld({ arg, value: arg });
  return [held.arg === arg ? held.value : arg, (value) => setHeld({ arg, value })];
}

function Harness({ args, initial }: { args: TimelineProps; initial: Track[] }): ReactElement {
  const [tracks, setTracks] = useState(initial);
  const [playhead, setPlayhead] = useState(args.playhead);
  const [mode, setMode] = useArg(args.mode);
  return (
    // A fixed-height flex column is load-bearing: <Timeline> shrinks into it
    // and scrolls `.lanes`, where a plain block would let it overflow.
    <div className={st.frame}>
      <Timeline
        {...args}
        tracks={tracks}
        playhead={playhead}
        mode={mode}
        onModeChange={setMode}
        onChange={setTracks}
        onSeek={setPlayhead}
        renderKeyEditor={({ key }) => <span>value: {String(key.value)}</span>}
      />
    </div>
  );
}

const flat = (): Track[] => ([
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 800, value: 120, easing: 'easeOutCubic' }, { t: 1600, value: 40 }], onTick: () => {} },
  { kind: 'sampled', label: 'opacity', keys: [{ t: 0, value: 0 }, { t: 400, value: 1 }], onTick: () => {} },
  { kind: 'event', label: 'footstep', events: [{ t: 300, fire: () => {} }, { t: 900, fire: () => {} }, { t: 1500, fire: () => {} }] },
] as Track[]);

const withNested = (): Track[] => ([
  ...flat(),
  {
    kind: 'timeline', label: 'blink', at: 600,
    timeline: { tracks: [{ kind: 'sampled', label: 'lid', keys: [{ t: 0, value: 1 }, { t: 200, value: 0 }], onTick: () => {} }], duration: 400 },
  },
] as Track[]);

export const Dope: Story = {
  args: { duration: 2000, playhead: 0 },
  render: (args) => <Harness args={args} initial={flat()} />,
};
export const Graph: Story = {
  args: { duration: 2000, playhead: 0, mode: 'graph' },
  render: (args) => <Harness args={args} initial={flat()} />,
};
const bezier = (): Track[] => {
  const tracks = flat();
  const x = tracks[0] as { keys: { t: number; value: number; easing?: unknown }[] };
  x.keys[1] = { ...x.keys[1], easing: { bezier: [0.2, 0.9, 0.3, 1] } };
  return tracks;
};

export const GraphBezier: Story = {
  args: { duration: 2000, playhead: 0, mode: 'graph' },
  render: (args) => <Harness args={args} initial={bezier()} />,
};
export const Nested: Story = {
  args: { duration: 2000, playhead: 0 },
  render: (args) => <Harness args={args} initial={withNested()} />,
};

/** The transport bound to a running timeline: play/pause, loop, rate and a
 *  live playhead. The other stories render `<Transport>` with inert defaults. */
function LiveHarness(): ReactElement {
  const animator = useAnimator();
  const [handle, setHandle] = useState<TimelineHandle | null>(null);
  const tracks = useRef(flat());
  useEffect(() => {
    const tl = animator.timeline({ tracks: tracks.current, loop: true });
    setHandle(tl);
    return () => tl.cancel();
  }, [animator]);
  return (
    <div className={st.frame}>
      {handle ? (
        <AnimatedTimeline
          handle={handle}
          renderKeyEditor={({ key }) => <span>value: {String(key.value)}</span>}
        />
      ) : null}
    </div>
  );
}

export const Live: Story = { render: () => <LiveHarness /> };
