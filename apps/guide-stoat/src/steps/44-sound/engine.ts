import { createContext, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createAudioEngine, type AudioEngine } from '@weasel-js/audio';
import type { NewBooking } from './bookings';

/** The example's buses, in order: clicks on `ui`, the lab's notes on `music`. */
const BUSES = ['ui', 'music'];
/** How long a change of volume takes to reach the buses, in ms, so a slider's drag does not crackle. */
const VOLUME_RAMP_MS = 50;

/** What the canvas's click and the lab's pattern share: the engine, while sound is on, and the log. */
export interface SoundTools {
  engine: AudioEngine | null;
  /** Which engine this is, counted from 1, or 0 while there is none: the key for state that belongs to one engine. */
  life: number;
  /** Whether the engine's context runs. The engine drops a sound asked for while it does not. */
  running: boolean;
  record: (booking: NewBooking) => void;
}

/** Hands the engine and the log to the lab's trial, which the lab renders far below the component that holds them. */
export const SoundContext = createContext<SoundTools>({ engine: null, life: 0, running: false, record: () => {} });

/** Sets every bus's fader to `volume`, stepped or over `rampMs`. */
function setVolume(engine: AudioEngine, volume: number, rampMs?: number): void {
  for (const bus of engine.busNames()) engine.bus(bus).setGain(volume, rampMs);
}

const NO_ENGINE = { engine: null, life: 0 };

const noSubscribe = () => () => {};

/**
 * The example's audio engine: none until `toggle` is called from a press, which makes one, and gone again on the
 * next press. Answers the engine, which one it is (`life`), its context's state (`null` while there is none),
 * whether the browser refused to start it, whether the last press could not make one at all, and the toggle.
 */
export function useSoundEngine(volume: number) {
  const [{ engine, life }, setHeld] = useState<{ engine: AudioEngine | null; life: number }>(NO_ENGINE);
  const lives = useRef(0);
  // The engine whose context would not resume, so a refusal that arrives late says nothing of the engine after it.
  const [refused, setRefused] = useState<AudioEngine | null>(null);
  // The browser would not make a context at all, as when a page holds as many as it allows.
  const [failed, setFailed] = useState(false);
  // Disposing stops every voice and the scheduler, ends the timer worker, and closes the context the engine made.
  useEffect(() => (engine ? () => engine.dispose() : undefined), [engine]);
  useEffect(() => {
    if (engine) setVolume(engine, volume, VOLUME_RAMP_MS);
  }, [engine, volume]);
  const subscribe = useCallback((changed: () => void) => {
    if (!engine) return noSubscribe();
    const onChange = () => {
      if (engine.state() === 'running') setRefused(null);
      changed();
    };
    engine.context.addEventListener('statechange', onChange);
    return () => engine.context.removeEventListener('statechange', onChange);
  }, [engine]);
  const state = useSyncExternalStore(subscribe, () => engine?.state() ?? null);
  // --8<-- [start:toggle-engine]
  const toggle = () => {
    if (engine) {
      setHeld(NO_ENGINE);
      setRefused(null);
      return;
    }
    // Made inside the press, so the browser lets its context run; `unlock` resumes it if it opened suspended.
    let made: AudioEngine;
    try {
      made = createAudioEngine({ buses: BUSES });
    } catch {
      setFailed(true);
      return;
    }
    setFailed(false);
    setVolume(made, volume);
    // Kept if the browser refuses: the engine tries again on each later press or key until its context runs.
    made.unlock().catch(() => setRefused(made));
    lives.current += 1;
    setHeld({ engine: made, life: lives.current });
  };
  // --8<-- [end:toggle-engine]
  return { engine, life, state, refused: engine !== null && refused === engine, failed, toggle };
}

/** What the toolbar says of the engine. */
export function statusOf({ state, refused, failed }: {
  state: AudioContextState | null;
  refused: boolean;
  failed: boolean;
}): string {
  if (failed) return 'Could not start: press Sound to try again';
  if (state === 'running') return 'On';
  if (state === 'interrupted') return 'Interrupted by the system';
  if (refused) return 'Could not start: press anywhere to try again';
  if (state === 'suspended') return 'Waiting for a press';
  return 'Off: press Sound to start';
}
