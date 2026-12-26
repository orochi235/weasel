import { useLayoutEffect } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AudioEngine } from '@weasel-js/audio';
import { BOOKING_LEAD_MS, bookClick } from './click';
import { SoundContext, statusOf, useSoundEngine } from './engine';
import { PatternPanel } from './patternInstrument';

const audio = vi.hoisted(() => ({ make: () => ({}) }));
vi.mock('@weasel-js/audio', async (original) => ({ ...(await original<object>()), createAudioEngine: () => audio.make() }));

/** An engine whose context runs, stops, and refuses to resume, and whose clock moves, as the test says. */
function fakeEngine() {
  const context = new EventTarget();
  let state: AudioContextState = 'suspended';
  let clock = 0;
  let disposed = false;
  let refuse = (_error: Error) => {};
  const due: { when: number; fire: (when: number) => void }[] = [];
  const engine = {
    context, state: () => state, now: () => clock, busNames: () => [], cancelKey: () => {},
    unlock: () => new Promise<void>((_, reject) => { refuse = reject; }),
    playNote: vi.fn(() => ({ isPlaying: () => false, release: () => {} })),
    schedule: (when: number, fire: (when: number) => void) => { due.push({ when, fire }); },
    disposed: () => disposed, dispose: () => { disposed = true; },
  };
  /** Fires the step waiting at the time it was booked for, as the scheduler does. */
  const fire = () => {
    const next = due.shift();
    next?.fire(next.when);
  };
  return {
    engine: engine as unknown as AudioEngine,
    set: (next: AudioContextState) => act(() => { state = next; context.dispatchEvent(new Event('statechange')); }),
    /** Moves the audio clock to `ms`. */
    at: (ms: number) => { clock = ms; },
    /** When each step waiting was booked for. */
    booked: () => due.map((d) => d.when),
    fire,
    step: () => act(fire),
    refuse: () => act(async () => { refuse(new Error('refused')); }),
  };
}

const record = vi.fn();
let made: ReturnType<typeof fakeEngine>[] = [];
beforeEach(() => {
  made = [];
  audio.make = () => {
    made.push(fakeEngine());
    return made.at(-1)!.engine;
  };
});
afterEach(() => {
  cleanup();
  record.mockClear();
});

/** Calls `onCommit` from a layout effect after the panel's, as a scheduler pass may run before passive effects. */
function AfterPanel({ onCommit }: { onCommit?: () => void }) {
  useLayoutEffect(() => onCommit?.(), [onCommit]);
  return null;
}

function Example({ tempo = 120, onCommit }: { tempo?: number; onCommit?: () => void }) {
  const sound = useSoundEngine(1);
  return (
    <SoundContext.Provider value={{ engine: sound.engine, life: sound.life, running: sound.state === 'running', record }}>
      <button onClick={sound.toggle}>Sound</button>
      <output>{statusOf(sound)}</output>
      <PatternPanel tempo={tempo} />
      <AfterPanel onCommit={onCommit} />
    </SoundContext.Provider>
  );
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pressed = () => screen.getByRole('button', { name: 'Play' }).getAttribute('aria-pressed');
const status = () => screen.getByRole('status').textContent;
const steps = () => record.mock.calls.map(([booking]) => booking.step);
const lastBooking = () => record.mock.calls.at(-1)?.[0];

/** Sound on and running, the clock at `now`, and the pattern playing. */
function playing(now = 0) {
  const app = render(<Example />);
  press('Sound');
  made[0].at(now);
  made[0].set('running');
  press('Play');
  return app;
}

it('starts the pattern a lead ahead of the audio clock', () => {
  playing(1000);
  expect(made[0].booked()).toEqual([1000 + BOOKING_LEAD_MS]);
  made[0].step();
  expect(lastBooking()).toMatchObject({ step: 0, when: 1000 + BOOKING_LEAD_MS, ahead: BOOKING_LEAD_MS });
});

it('logs a step fired late at the time its note starts, not the time it was booked for', () => {
  playing();
  made[0].step();
  // 120 bpm at two steps to a beat: the second step is booked 250 ms after the first.
  expect(made[0].booked()).toEqual([BOOKING_LEAD_MS + 250]);
  made[0].at(BOOKING_LEAD_MS + 290);
  made[0].step();
  expect(lastBooking()).toMatchObject({ step: 1, when: BOOKING_LEAD_MS + 290, ahead: 0 });
  expect(screen.getByLabelText('Last booked').textContent).toContain('0.0 ms');
});

it('books the step after a tempo change at the new tempo, from the commit that shows it', () => {
  const { rerender } = playing();
  made[0].step();
  const second = BOOKING_LEAD_MS + 250;
  rerender(<Example tempo={60} onCommit={made[0].fire} />);
  expect(lastBooking()).toMatchObject({ step: 1, when: second });
  // At 60 bpm a step is 500 ms.
  expect(made[0].booked()).toEqual([second + 500]);
});

it('says so when the browser will not make an engine at all', () => {
  render(<Example />);
  const make = audio.make;
  audio.make = () => { throw new Error('too many contexts'); };
  press('Sound');
  expect(status()).toBe('Could not start: press Sound to try again');
  audio.make = make;
  press('Sound');
  expect(status()).toBe('Waiting for a press');
});

it('holds Play until the context runs, then books from the first note', () => {
  render(<Example />);
  press('Sound');
  press('Play');
  made[0].step();
  expect(pressed()).toBe('true');
  expect(steps()).toEqual([]);
  made[0].set('running');
  made[0].step();
  expect(steps()).toEqual([0]);
});

it('cancels a waiting Play on a second press', () => {
  render(<Example />);
  press('Sound');
  press('Play');
  press('Play');
  expect(pressed()).toBe('false');
  made[0].set('running');
  made[0].step();
  expect(steps()).toEqual([]);
});

it('keeps a pattern through a suspension, booking nothing the engine drops', () => {
  render(<Example />);
  press('Sound');
  made[0].set('running');
  press('Play');
  made[0].step();
  made[0].set('suspended');
  made[0].step();
  expect(steps()).toEqual([0]);
  made[0].set('running');
  expect(pressed()).toBe('true');
  made[0].step();
  expect(steps()).toEqual([0, 2]);
});

it('books no click while the context is not running', () => {
  const { engine, set } = fakeEngine();
  expect(bookClick(engine)).toBeNull();
  expect(engine.playNote).not.toHaveBeenCalled();
  set('running');
  expect(bookClick(engine)).toMatchObject({ sound: 'Click' });
});

it('says why sound is silent', async () => {
  render(<Example />);
  press('Sound');
  expect(status()).toBe('Waiting for a press');
  await made[0].refuse();
  expect(status()).toMatch(/^Could not start/);
  expect(made[0].engine.disposed()).toBe(false);
  made[0].set('running');
  expect(status()).toBe('On');
  made[0].set('interrupted');
  expect(status()).toBe('Interrupted by the system');
  made[0].set('suspended');
  expect(status()).toBe('Waiting for a press');
});

it('ignores a refusal of an engine already replaced', async () => {
  render(<Example />);
  press('Sound');
  press('Sound');
  press('Sound');
  await made[0].refuse();
  expect(status()).toBe('Waiting for a press');
});
