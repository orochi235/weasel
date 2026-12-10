import { defineInstrument, Lab, useClockFrame, useTransportControl, useTrialClock } from '@weasel-js/labkit';
import { Button } from '@weasel-js/ui/components/Button';
import { useRef } from 'react';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';
import s from './TrialClockDemo.module.css';

const RADIUS = 160;

const seconds = (elapsed: number) => `${(elapsed / 1000).toFixed(2)}s`;

/** Play, pause and reverse through the trial's transport: the control the lab's
 *  own transport keys work, so both read and keep one speed and direction. */
function TransportButtons() {
  const transport = useTransportControl();
  if (!transport) return null;
  return (
    <>
      <Button onClick={transport.toggle}>{transport.playing ? 'Pause' : 'Play'}</Button>
      <Button onClick={() => transport.setBackward(!transport.backward)}>
        {transport.backward ? 'Forward' : 'Reverse'}
      </Button>
    </>
  );
}

/** The transport's buttons, and the clock's time written per frame without re-rendering. */
function Controls() {
  const clock = useTrialClock();
  const readout = useRef<HTMLSpanElement>(null);
  useClockFrame((elapsed) => {
    if (readout.current) readout.current.textContent = seconds(elapsed);
  });
  if (!clock) return null;
  return (
    <div className={s.controls}>
      <TransportButtons />
      <span ref={readout} className={s.readout}>{seconds(clock.elapsed)}</span>
    </div>
  );
}

const orbit = defineInstrument({
  name: 'Orbit',
  initialState: () => ({}),
  clock: { duration: 4000, loop: true },
  canvas: {
    initialView: (size) => ({ zoom: 1, pan: { x: size.width / 2, y: size.height / 2 } }),
    layers: [
      {
        id: 'track',
        draw: (ctx, { zoom }) => {
          ctx.strokeStyle = '#888';
          ctx.lineWidth = 1 / zoom;
          ctx.beginPath();
          ctx.arc(0, 0, RADIUS, 0, Math.PI * 2);
          ctx.stroke();
        },
      },
      {
        id: 'planet',
        timed: true,
        draw: (ctx, { phase }) => {
          const angle = phase * Math.PI * 2;
          ctx.fillStyle = '#8e4ec6';
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * RADIUS, Math.sin(angle) * RADIUS, 14, 0, Math.PI * 2);
          ctx.fill();
        },
      },
    ],
  },
  render: () => <Controls />,
});

export function TrialClockDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Trial clock" instruments={[orbit]} />
    </div>
  );
}
