import type { AudioEngine, NoteOptions } from '@weasel-js/audio';
import type { NewBooking } from './bookings';

// --8<-- [start:click-lead-ms]
/** How far ahead of the audio clock a sound asked for now is booked, in ms: a moment the audio thread has not reached
 *  when the note's nodes are built, at the end of the task that asked for it. A click and a pattern's first note
 *  both take it. */
export const BOOKING_LEAD_MS = 10;
// --8<-- [end:click-lead-ms]

// --8<-- [start:click]
/** The click: a high triangle note gated for a few ms, which dies away over its release. It plays on the `ui` bus. */
const CLICK: Omit<NoteOptions, 'when'> = {
  pitch: 'A5',
  wave: 'triangle',
  duration: 6,
  envelope: { attack: 1, release: 40 },
  gain: 0.6,
  bus: 'ui',
};

/** Books one click on `engine`, `BOOKING_LEAD_MS` ahead of its clock, and answers the booking for the log, or `null`
 *  while the engine's context is not running, when it would drop the click. */
export function bookClick(engine: AudioEngine): NewBooking | null {
  if (engine.state() !== 'running') return null;
  const now = engine.now();
  const when = now + BOOKING_LEAD_MS;
  engine.playNote({ ...CLICK, when });
  return { sound: 'Click', step: null, when, ahead: when - now };
}
// --8<-- [end:click]
