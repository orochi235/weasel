import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AudioEngine } from '@weasel-js/audio';
import { bookClick } from './click';
import { SoundContext, statusOf, useSoundEngine } from './engine';
import { PatternPanel } from './patternInstrument';

const audio = vi.hoisted(() => ({ make: () => ({}) }));
vi.mock('@weasel-js/audio', async (original) => ({ ...(await original<object>()), createAudioEngine: () => audio.make() }));

/** An engine whose context runs, stops, and refuses to resume as the test says. */
function fakeEngine() {
  const context = new EventTarget();
  let state: AudioContextState = 'suspended';
  let disposed = false;
  let refuse = (_error: Error) => {};
  const due: ((when: number) => void)[] = [];
  const engine = {
    context, state: () => state, now: () => 0, busNames: () => [], cancelKey: () => {},
    unlock: () => new Promise<void>((_, reject) => { refuse = reject; }),
    playNote: vi.fn(() => ({ isPlaying: () => false, release: () => {} })),
    schedule: (_when: number, fire: (when: number) => void) => { due.push(fire); },
    disposed: () => disposed, dispose: () => { disposed = true; },
  };
  return {
    engine: engine as unknown as AudioEngine,
    set: (next: AudioContextState) => act(() => { state = next; context.dispatchEvent(new Event('statechange')); }),
    /** Fires the step waiting, as the scheduler does. */
    step: () => act(() => { due.shift()?.(0); }),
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

function Example() {
  const sound = useSoundEngine(1);
  return (
    <SoundContext.Provider value={{ engine: sound.engine, life: sound.life, running: sound.state === 'running', record }}>
      <button onClick={sound.toggle}>Sound</button>
      <output>{statusOf(sound)}</output>
      <PatternPanel tempo={120} />
    </SoundContext.Provider>
  );
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pressed = () => screen.getByRole('button', { name: 'Play' }).getAttribute('aria-pressed');
const status = () => screen.getByRole('status').textContent;
const steps = () => record.mock.calls.map(([booking]) => booking.step);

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
