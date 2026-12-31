import '@weasel-js/theme/tokens.css';
import '../../page.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { patternLength } from '@weasel-js/audio';
import { placedPagesOf, worldPoseOf, type RectPose } from '@weasel-js/core';
import { viewWorldToScreen } from '@weasel-js/geom';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { defaultConfigOf, labIndexedDbAdapter } from '@weasel-js/labkit';
import { ID, createFirstScene } from '../40-export/document';
import { BOOKING_LEAD_MS } from './click';
import { NOTES, PATTERN, STEPS_PER_BEAT } from './pattern';
import { patternInstrument } from './patternInstrument';
import { STORAGE_KEY } from './PatternLab';
import { OPENING, Sound } from './Sound';
import { openingView } from '../42-scene-motion/opening';
import { expectPanesFit } from '../37-views/testing/narrowFrame';
import { expectSeamFollows } from '../37-views/testing/seamDirection';

type At = { x: number; y: number };

/** Start's fill, in Stoat's first document, and its pose in the world. */
const START = '#9ecae1';
const START_POSE = worldPoseOf(createFirstScene(), ID.start, 'document') as RectPose;
/** Inside Start, clear of its label. */
const IN_START = { x: START_POSE.x + 15, y: START_POSE.y + 15 };
/** Just above Start: inside it once a drag has lifted it `RISE`. */
const ABOVE_START = { x: START_POSE.x + 15, y: START_POSE.y - 5 };
/** How far each drag lifts Start, in world units. Start begins on the line through the group's middle, and its top
 *  is 10 units under the group's top, so a snap holds the drag from its first frame to its last. */
const RISE = 10;
/** Every record the lab keeps starts with this. */
const PREFIX = `lk:${STORAGE_KEY}`;

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** IndexedDB outlives each test, so the lab's records are removed around every one. */
async function forgetLab() {
  for (const [key] of await labIndexedDbAdapter.list(PREFIX)) await labIndexedDbAdapter.delete(key);
}

// A canvas off the screen never paints.
beforeAll(async () => {
  await page.viewport(1200, 900);
});
beforeEach(forgetLab);
afterEach(async () => {
  cleanup();
  // An unmounting lab sends what it still holds; its records are removed once that has landed.
  await pause(300);
  await forgetLab();
});

/** The canvas pixel under a point given in CSS pixels from the canvas's corner, as `#rrggbb`. */
function colorAt(canvas: HTMLCanvasElement, at: At): string {
  const dpr = canvas.width / canvas.getBoundingClientRect().width;
  const [r, g, b] = pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** The example in the page's own frame, with readers for what it shows, once the lab's trial has loaded and the
 *  canvas has painted Start. Every control is found afresh on each use, in the toolbar or the pane that holds it. */
async function mount() {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  const app = render(<div className="stoat-app"><div className="stoat-step"><Sound /></div></div>, { container: root });
  const canvas = app.getByRole('region', { name: 'Boxes' }).querySelector('canvas')!;
  const bar = app.getByRole('toolbar', { name: 'Sound' });
  const log = app.getByRole('region', { name: 'Booked' });
  const trial = await app.findByLabelText('Trial Pattern');
  // The view the example opened at: the first page fitted to the canvas's measured size.
  await expect.poll(() => canvas.getBoundingClientRect().width).toBeGreaterThan(0);
  const { width, height } = canvas.getBoundingClientRect();
  const view = openingView(placedPagesOf(createFirstScene())[0]!, { width, height }, OPENING);
  const color = (world: At) => colorAt(canvas, viewWorldToScreen(view, world));
  await expect.poll(() => color(IN_START)).toBe(START);
  const pointer = (type: string, world: At) => {
    const rect = canvas.getBoundingClientRect();
    const at = viewWorldToScreen(view, world);
    canvas.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  const status = () => within(bar).getByRole('status', { name: 'Sound status' }).textContent;
  const sound = () => within(bar).getByRole('button', { name: 'Sound' });
  return {
    canvas,
    color,
    sound,
    status,
    /** Presses inside Start, lifts it `rise` world units in steps, and lets go. */
    lift: (rise: number) => {
      pointer('pointerdown', IN_START);
      for (let i = 1; i <= 10; i++) pointer('pointermove', { x: IN_START.x, y: IN_START.y - (rise * i) / 10 });
      pointer('pointerup', { x: IN_START.x, y: IN_START.y - rise });
    },
    /** The press that starts audio, as a person makes it, and the wait for the engine's context to run. */
    soundOn: async () => {
      await userEvent.click(sound());
      await expect.poll(status).toBe('On');
    },
    trial,
    snapBox: () => within(bar).getByRole('checkbox', { name: 'Snap' }),
    play: () => within(trial).getByRole('button', { name: 'Play' }),
    canvasSeam: () => app.getByRole('separator', { name: 'Resize canvas' }),
    /** The lab's readout: the step last booked, its note, and how far ahead it was. */
    lastBooked: () => [...within(trial).getByLabelText('Last booked').querySelectorAll('dd')].map((dd) => dd.textContent),
    /** The log's rows, newest first. The empty log's one row has a single cell. */
    bookings: () => within(log).queryAllByRole('row')
      .map((row) => within(row).queryAllByRole('cell').map((cell) => cell.textContent ?? ''))
      .filter((cells) => cells.length === 4)
      .map(([sound, step, at, ahead]) => ({
        sound, step: step === '' ? null : Number(step), at: Number(at), ahead: Number(ahead),
      })),
  };
}

it('books nothing until a press turns sound on', async () => {
  const app = await mount();
  expect(app.status()).toBe('Off: press Sound to start');
  expect(app.play().getAttribute('aria-disabled')).toBe('true');
  // A drag that snaps, with no engine to book on.
  app.lift(RISE);
  await expect.poll(() => app.color(ABOVE_START)).toBe(START);
  expect(app.bookings()).toEqual([]);
  await app.soundOn();
  expect(app.bookings()).toEqual([]);
});

it('books one click, ahead of the audio clock, when a drag snaps', async () => {
  const app = await mount();
  await app.soundOn();
  app.lift(RISE);
  await expect.poll(() => app.color(ABOVE_START)).toBe(START);
  await expect.poll(() => app.bookings().length).toBe(1);
  const [click] = app.bookings();
  expect(click?.sound).toBe('Click');
  expect(click?.step).toBeNull();
  expect(click?.ahead).toBeCloseTo(BOOKING_LEAD_MS, 1);
});

it('books nothing for a drag that does not snap', async () => {
  const app = await mount();
  await app.soundOn();
  fireEvent.click(app.snapBox());
  app.lift(RISE);
  await expect.poll(() => app.color(ABOVE_START)).toBe(START);
  expect(app.bookings()).toEqual([]);
});

it("books the pattern's notes a step apart at the lab's tempo", async () => {
  const app = await mount();
  await app.soundOn();
  await userEvent.click(app.play());
  await expect.poll(() => app.bookings().length, { timeout: 5000 }).toBeGreaterThanOrEqual(3);
  // Oldest first. Every row is a step's note: nothing here snaps.
  const notes = app.bookings().reverse().map((b) => ({ ...b, step: (b.step ?? 0) - 1 }));
  const { tempo } = defaultConfigOf(patternInstrument);
  const stepMs = 60_000 / tempo / STEPS_PER_BEAT;
  const length = patternLength(PATTERN, STEPS_PER_BEAT);
  notes.forEach((note, i) => {
    expect(note.sound).toBe(NOTES[note.step]);
    const before = notes[i - 1];
    // A step fired late is logged when its note really starts, now, with nothing ahead, so only steps booked on time
    // are a whole number of steps apart.
    if (!before || note.ahead === 0 || before.ahead === 0) return;
    // A stalled pass skips ahead whole steps, so the gap is a whole number of them.
    const steps = (note.step - before.step + length) % length;
    expect(steps).toBeGreaterThan(0);
    // Each time is shown to a tenth of a ms.
    expect(Math.abs(note.at - before.at - steps * stepMs)).toBeLessThan(0.11);
  });
});

it('forgets the last step booked when sound is turned off and on again', async () => {
  const app = await mount();
  await app.soundOn();
  await userEvent.click(app.play());
  await expect.poll(app.lastBooked).not.toEqual(['–', '–', '–']);
  await userEvent.click(app.sound());
  await expect.poll(app.status).toBe('Off: press Sound to start');
  await app.soundOn();
  expect(app.lastBooked()).toEqual(['–', '–', '–']);
  expect(app.play().getAttribute('aria-pressed')).toBe('false');
});

it('scrolls a full log inside the height the canvas was dragged to', async () => {
  const app = await mount();
  await app.soundOn();
  await userEvent.click(app.play());
  await expect.poll(() => app.bookings().length, { timeout: 5000 }).toBe(6);
  fireEvent.keyDown(app.canvasSeam(), { key: 'Home' });
  await expect.poll(() => app.canvas.getBoundingClientRect().height).toBe(160);
  // Between them is the row's bottom border and the column's gap.
  const blank = app.canvasSeam().getBoundingClientRect().top - app.canvas.getBoundingClientRect().bottom;
  expect(blank).toBeLessThan(20);
});

it('keeps the canvas and the log inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Sound />, 'Resize log');
});

it('offers no way to add a second trial or clone this one', async () => {
  const app = await mount();
  expect(within(app.trial).queryByRole('button', { name: 'Clone trial' })).toBeNull();
  expect(document.querySelector('[aria-label="Add trial"]')).toBeNull();
});

it('moves the log\'s seam the way the pointer and the arrows go, in either direction', async () => {
  await expectSeamFollows(<Sound />, 'Resize log');
});

it('opens on the whole first page in a narrow frame', async () => {
  const app = render(<div style={{ width: 375, height: 640 }}><Sound /></div>);
  const stage = app.getByRole('region', { name: 'Boxes' });
  const canvas = stage.querySelector('canvas')!;
  const [page] = placedPagesOf(createFirstScene());
  // Wait for the canvas to take the width the split leaves it.
  await expect.poll(() => stage.getBoundingClientRect().width).toBeLessThan(250);
  const { width, height } = canvas.getBoundingClientRect();
  const view = openingView(page!, { width, height }, OPENING);
  expect(view.scale.x).toBeLessThan(OPENING.start.scale.x);
  const right = viewWorldToScreen(view, { x: page!.x + page!.width, y: page!.y });
  expect(right.x).toBeLessThanOrEqual(canvas.getBoundingClientRect().width);
  // Paper just inside the page's right edge, below the lane.
  await expect.poll(() => colorAt(canvas, viewWorldToScreen(view, { x: page!.x + page!.width - 10, y: page!.y + page!.height - 5 }))).toBe('#ffffff');
});

it('keeps Play and Tempo reachable in a short frame with the canvas at its tallest', async () => {
  const app = render(
    <div className="stoat-app" style={{ width: 832, height: 400 }}><div className="stoat-step"><Sound /></div></div>,
  );
  const step = app.container.querySelector<HTMLElement>('.stoat-step')!;
  const trial = await app.findByLabelText('Trial Pattern');
  fireEvent.keyDown(app.getByRole('separator', { name: 'Resize canvas' }), { key: 'End' });
  const canvas = app.getByRole('region', { name: 'Boxes' }).querySelector('canvas')!;
  await expect.poll(() => canvas.getBoundingClientRect().height).toBe(320);
  // As tall as it is in the chapter's 832 by 600 frame with the canvas at its tallest.
  await expect.poll(() => trial.closest('.sound-lab')!.getBoundingClientRect().height).toBeGreaterThanOrEqual(221);
  step.scrollTop = step.scrollHeight;
  const frame = step.getBoundingClientRect();
  for (const control of [within(trial).getByRole('button', { name: 'Play' }), within(trial).getByRole('slider', { name: /Tempo/ })]) {
    const box = control.getBoundingClientRect();
    expect(box.height).toBeGreaterThan(0);
    expect(box.top).toBeGreaterThanOrEqual(frame.top);
    expect(box.bottom).toBeLessThanOrEqual(frame.bottom);
  }
});
