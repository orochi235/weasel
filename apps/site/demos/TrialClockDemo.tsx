import { defineInstrument, Lab, TrialTransport } from '@weasel-js/labkit';
import '@weasel-js/labkit/styles.css';
import 'windease/styles.css';

const RADIUS = 160;

const orbit = defineInstrument({
  name: 'Orbit',
  initialState: () => ({}),
  clock: { duration: 4000, loop: true, rate: 1 },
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
  // A trial draws no play controls of its own unless it is presented.
  chrome: [{ id: 'transport', region: 'status', render: () => <TrialTransport /> }],
  render: () => null,
});

export function TrialClockDemo() {
  return (
    <div className="ckd-lab-frame">
      <Lab title="Trial clock" instruments={[orbit]} />
    </div>
  );
}
