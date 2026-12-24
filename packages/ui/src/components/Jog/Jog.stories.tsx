import type { Meta, StoryObj } from "@weasel-js/forge";
import { useVisibleRaf } from "@weasel-js/react";
import { Along, type AlongArc } from "@weasel-js/ui/components/Along";
import { Jog, type JogProps } from "@weasel-js/ui/components/Jog";
import { useEffect, useRef, useState } from "react";
import s from "./Jog.stories.module.css";

const meta: Meta<typeof Jog> = {
	title: "ui/Jog",
	component: Jog,
};
export default meta;

type Story = StoryObj<typeof Jog>;

/** Steps a playing story advances a second. */
const STEPS_PER_SECOND = 4;

/** A Jog holding its own `index` and `playing`, taken up again from the args whenever either changes, so the controls
 *  reach the preview after any click. Playing advances a step at a time, stops on the last, and waits while the Jog is
 *  held. Play on the last step starts over. */
function useLive(args: JogProps, scrub?: boolean): JogProps {
	const { count } = args;
	const last = Math.max(0, count - 1);
	const [index, setIndex] = useState(args.index);
	const [playing, setPlaying] = useState(args.playing);
	// Taken up during render, against the args last seen, so a changed arg reaches the preview in the same pass.
	const [seen, setSeen] = useState({
		index: args.index,
		playing: args.playing,
	});
	if (seen.index !== args.index || seen.playing !== args.playing) {
		if (seen.index !== args.index) setIndex(args.index);
		if (seen.playing !== args.playing) setPlaying(args.playing);
		setSeen({ index: args.index, playing: args.playing });
	}
	const clamp = (step: number) => Math.min(last, Math.max(0, step));
	const at = clamp(index);
	const held = args.disabled === true || args.readOnly === true;
	if (playing && at >= last) setPlaying(false);
	const seek = (next: number) => setIndex(clamp(next));
	useEvery(playing && !held && at < last, 1000 / STEPS_PER_SECOND, () =>
		seek(at + 1),
	);
	return {
		...args,
		index: at,
		playing,
		onPlayingChange: (next) => {
			if (next && at >= last) seek(0);
			setPlaying(next);
		},
		onStep: (by) => seek(at + by),
		...(scrub ? { onSeek: seek } : {}),
	};
}

/** Calls `tick` every `ms` while `on`, on frames only someone can see. */
function useEvery(on: boolean, ms: number, tick: () => void): void {
	const since = useRef<number | null>(null);
	const loop = useVisibleRaf(
		(now, self) => {
			if (since.current === null) since.current = now;
			else if (now - since.current >= ms) {
				since.current = now;
				tick();
			}
			self.request();
		},
		{
			onResume: () => {
				since.current = null;
			},
		},
	);
	useEffect(() => {
		if (!on) return;
		since.current = null;
		loop.request();
		return () => loop.cancel();
	}, [on, loop]);
}

function Live({ args, scrub }: { args: JogProps; scrub?: boolean }) {
	return (
		<div className={s.strip}>
			<Jog {...useLive(args, scrub)} />
		</div>
	);
}

function Dial({
	args,
	arc,
	scrub,
}: {
	args: JogProps;
	arc: AlongArc;
	scrub?: boolean;
}) {
	return (
		<div className={s.dial}>
			<Along arc={arc}>
				<Jog {...useLive(args, scrub)} />
			</Along>
		</div>
	);
}

const caption = "the caption sits last, where it cannot shove the row";

export const Steps: Story = {
	args: { index: 2, count: 9, playing: false, caption },
	render: (args) => <Live args={args} scrub />,
};
export const Beats: Story = {
	args: { index: 2, count: 24, playing: false, unit: "Beat", caption },
	render: (args) => <Live args={args} scrub />,
};
/** A long list is where the readout's padding earns itself: 9 to 10 to 100 never shifts. */
export const Long: Story = {
	args: { index: 2, count: 120, playing: false, caption },
	render: (args) => <Live args={args} scrub />,
};
/** No `onSeek`, so the buttons are the whole control. */
export const NoScrubber: Story = {
	args: { index: 2, count: 9, playing: false, caption },
	render: (args) => <Live args={args} />,
};
/** Inside an `Along`: the buttons, readout and caption lie along the rim, and the scrubber follows it between them. */
export const AlongTopRim: Story = {
	args: { index: 2, count: 24, playing: false, unit: "Beat", caption: "intro" },
	render: (args) => (
		<Dial args={args} arc={{ start: 270, end: 90, inset: 16 }} scrub />
	),
};
/** Along the bottom rim the run still reads left to right, upright. */
export const AlongBottomRim: Story = {
	args: { index: 2, count: 24, playing: false, unit: "Beat", caption: "intro" },
	render: (args) => (
		<Dial args={args} arc={{ start: 90, end: 270, inset: 16 }} scrub />
	),
};
/** No scrubber: the controls sit where the `Along` aligns them. */
export const AlongNoScrubber: Story = {
	args: { index: 2, count: 9, playing: false },
	render: (args) => (
		<Dial args={args} arc={{ start: 300, end: 60, inset: 16 }} />
	),
};
