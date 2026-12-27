import { after } from '@weasel-js/registry';
import { Transport } from '@weasel-js/ui/components/Transport';
import { useEffect, useRef } from 'react';
import { useTrialClock, useTrialClockHandle } from './hooks';
import { playedOut, transportControl } from './transportControl';
import { type TransportHold, transportHoldOf } from './transportHold';
import type { TrialClock } from './trialClock';
import { useTransportControl } from './useTransportControl';
import { useTransportKeys } from './useTransportKeys';

/** Props for `<TrialTransport>`. */
export interface TrialTransportProps {
  /** The trial whose clock it plays, resolved as `useTrialClock` does: this
   *  trial's, else the one it renders inside, else, outside every trial, the lab's focused trial's. */
  trialId?: string;
  /** Answer Space, the arrows, Home and End, R, and `<` / `>` on the page
   *  while focus is outside a field, a control and a canvas, which has keys
   *  of its own (the trial's, say). Default `false`. */
  keys?: boolean;
  /** Play a run that has played out again after this many ms, as Play would, until anyone works the clock from a
   *  transport. Omitted, a run that has played out stays where it stopped. */
  replay?: number;
  /** How a speed reads, shown and spoken. Default a multiplier, `0.5x`. */
  formatRate?: (rate: number) => string;
  className?: string;
}

/** Whether a `replay` may start `clock` over: played out, worked by no one's hand, and not already on its way from the
 *  end it stands at. */
function replays(clock: TrialClock, { touched, backward }: TransportHold): boolean {
  if (touched || clock.ramping || !playedOut(clock, backward)) return false;
  return backward && clock.seekable ? clock.rate <= 0 : clock.rate >= 0;
}

/**
 * weasel-ui's `<Transport>` bound to a trial clock: play and pause, speed and
 * loop, and — where the clock is seekable and has a duration — a scrub bar
 * over the current pass and a reverse switch. Renders nothing for a trial
 * without a clock.
 */
export function TrialTransport({
  trialId,
  keys = false,
  replay,
  formatRate,
  className,
}: TrialTransportProps) {
  const clock = useTrialClock(trialId);
  const handle = useTrialClockHandle(trialId);
  const control = useTransportControl(trialId);
  const root = useRef<HTMLDivElement | null>(null);
  useTransportKeys(root, control, keys);

  const due = clock !== null && control !== null && replays(clock, control);
  useEffect(() => {
    if (replay === undefined || !due || !clock) return;
    // Played as the transport's Play would, without marking the clock as worked by hand.
    return after(replay, () => {
      const hold = transportHoldOf(clock);
      const now = hold.get();
      // Read again: a change since the effect ran may not have rendered yet.
      if (!replays(clock, now)) return;
      transportControl(clock, now, hold.set, () => {}, handle?.restart).play();
    });
  }, [replay, due, clock, handle]);

  if (!clock || !control) return null;
  return (
    <div
      ref={root}
      className={className ? `lk-trial-transport ${className}` : 'lk-trial-transport'}
    >
      <Transport
        playing={control.playing}
        loop={clock.loop}
        rate={control.speed}
        rates={clock.speeds}
        {...(formatRate ? { formatRate } : {})}
        start={control.start}
        playhead={control.playhead}
        duration={control.length}
        onPlayingChange={(next: boolean) => {
          if (next) control.play();
          else control.pause();
        }}
        onLoopChange={(loop: boolean | number) => {
          control.touch();
          // eslint-disable-next-line react-hooks/immutability -- the clock's loop is set by assignment
          clock.loop = loop;
        }}
        onRateChange={control.setSpeed}
        {...(control.scrubs
          ? {
              onSeek: control.seek,
              reverse: control.backward,
              onReverseChange: control.setBackward,
            }
          : {})}
      />
    </div>
  );
}
