import { frameAt } from '../frames';
import { createVoiceMixer, endedMessage } from '../worklet/voiceMixer';
import type { FromProcessor } from '../worklet/protocol';
import type { FakeAudioContext } from './fakeAudioContext';
import type { FakeWorkletNode } from './fakeWorklet';

const QUANTUM = 128;

// Rounded: a clock moved in thirds of a millisecond reads 2559.9999… frames where it has reached 2560, and would leave
// the quantum ending there unrendered until the next move.
const clockFrame = (ctx: FakeAudioContext): number => Math.round(ctx.currentTime * ctx.sampleRate * 1e6) / 1e6;

/** The audio thread behind one `FakeWorkletNode`: the real mixer, run by hand. */
export interface FakeProcessor {
  /** Render up to the context's clock, taking what was posted at the first
   *  quantum, as a port does. Its answers wait for `deliver`. */
  render(): void;
  /** Hand the engine what the processor posted, as the main thread's next task would. */
  deliver(): void;
  /** Ids sounding at the end of the last quantum. */
  sounding(): number[];
  /** The most voices that ever ended a quantum sounding. */
  peak(): number;
}

/** Drive `node` with the mixer its options describe, from the clock's present position. */
export function createFakeProcessor(ctx: FakeAudioContext, node: FakeWorkletNode): FakeProcessor {
  const mixer = createVoiceMixer(ctx.sampleRate, node.processorOptions);
  const starts = new Map<number, number>();
  const outbox: FromProcessor[] = [];
  const left = new Float32Array(QUANTUM);
  const right = new Float32Array(QUANTUM);
  let taken = 0;
  let frame = Math.floor(clockFrame(ctx) / QUANTUM) * QUANTUM;
  let peak = 0;
  const sounding = (): number[] => [...starts].filter(([, at]) => at < frame).map(([id]) => id);
  return {
    sounding,
    peak: () => peak,
    render() {
      const end = clockFrame(ctx);
      for (; frame + QUANTUM <= end; frame += QUANTUM) {
        for (; taken < node.posted.length; taken += 1) {
          const event = node.posted[taken];
          if (event.kind === 'note' || event.kind === 'noise') {
            starts.set(event.id, Math.max(frame, frameAt(event.at, ctx.sampleRate)));
          }
          if (event.kind === 'dispose') starts.clear();
          const answer = mixer.receive(event, frame);
          if (answer) outbox.push(answer);
        }
        for (const id of mixer.render(left, right, frame)) {
          starts.delete(id);
          outbox.push(endedMessage(mixer, id));
        }
        for (const id of mixer.over) outbox.push({ kind: 'over', id });
        peak = Math.max(peak, [...starts.values()].filter((at) => at < frame + QUANTUM).length);
      }
    },
    deliver() {
      for (const data of outbox.splice(0)) node.port.onmessage?.({ data });
    },
  };
}
