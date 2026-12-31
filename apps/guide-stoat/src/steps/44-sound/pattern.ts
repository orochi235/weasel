import { useEffect, useLayoutEffect, useState } from 'react';
import {
  createPatternPlayer, type AudioEngine, type PatternNote, type PatternPlayer, type SynthPatch,
} from '@weasel-js/audio';
import { useLatest } from '@weasel-js/react';
import { BOOKING_LEAD_MS } from './click';

// --8<-- [start:steps-per-beat]
/** Two steps to a beat, so a step is an eighth note. */
export const STEPS_PER_BEAT = 2;
/** The notes the pattern plays, one on each step, in order. */
export const NOTES = ['C4', 'E4', 'G4', 'C5', 'B4', 'G4', 'E4', 'D4'] as const;

/** A plucked timbre: three harmonics under an envelope that falls to a third of its peak while the note is held. */
const PLUCK: SynthPatch = {
  wave: [1, 0.5, 0.33],
  envelope: { attack: 4, decay: 120, sustain: 0.3, release: 80 },
};

/** The pattern: each note on its own step, gated for the one step, on the `music` bus. */
export const PATTERN: readonly PatternNote[] = NOTES.map((pitch, step) => ({
  ...PLUCK, step, pitch, gain: 0.4, bus: 'music',
}));
// --8<-- [end:steps-per-beat]

/**
 * Plays `PATTERN` on `engine` at `tempo`, from a press: at once, or from its first note when the engine's context
 * starts `running`. `onStep` hears each step the engine takes as it is booked: its index, the time it sounds, and how
 * far ahead of the audio clock that is. Answers whether it is playing or waiting to, and the press that starts or
 * stops it. The player belongs to the one engine, so a component calling this is keyed by it, and stops when that
 * component unmounts.
 */
export function usePattern(
  engine: AudioEngine | null,
  running: boolean,
  tempo: number,
  onStep: (step: number, when: number, ahead: number) => void,
) {
  const heard = useLatest(onStep);
  const [player, setPlayer] = useState<PatternPlayer | null>(null);
  // A tempo changed while it plays reaches the next step not yet booked. Set during the commit that shows it, since a
  // scheduler pass between that commit and a passive effect would book a step at the old tempo.
  useLayoutEffect(() => {
    player?.setTempo(tempo);
  }, [player, tempo]);
  // --8<-- [start:toggle-pattern]
  // Started once the context runs, since the engine drops a note booked before. A player that a suspension
  // interrupted is still playing, so starting it again does nothing. It starts a lead ahead of the clock, as a click
  // does, since the first step fires at the end of this task and the clock may have passed now by then.
  useEffect(() => {
    if (running && engine && player) player.start(engine.now() + BOOKING_LEAD_MS);
  }, [engine, player, running]);
  // Disposing an engine already silenced its player for good.
  useEffect(() => (engine && player ? () => {
    if (!engine.disposed()) player.stop();
  } : undefined), [engine, player]);
  const toggle = () => {
    if (player || !engine) {
      setPlayer(null);
      return;
    }
    setPlayer(createPatternPlayer(engine, {
      tempo,
      stepsPerBeat: STEPS_PER_BEAT,
      events: PATTERN,
      onStep: (step, when) => {
        // A context suspended mid-pattern drops the step's note.
        if (engine.state() !== 'running') return;
        // A step fired late sounds at once, since the engine starts a voice whose time has passed now.
        const now = engine.now();
        const at = Math.max(when, now);
        heard.current(step, at, at - now);
      },
    }));
  };
  // --8<-- [end:toggle-pattern]
  return { playing: player !== null, toggle };
}
