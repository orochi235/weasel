import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { sampleTrack, type ClipSampledTrack, type SkeletonPose } from '@weasel-js/animator';
import { isSolidPaint } from '@weasel-js/paint';
import { viewWorldToScreen } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { pixelAt } from '@weasel-js/core/testing/canvasPixels';
import { WALK_CYCLE } from './useWalkCycle';
import { Walk, walkView } from './Walk';
import { ID, createWalkerScene } from './walker';

type Figure = 'Body committed' | 'Leg committed' | 'Body shown' | 'Leg shown';

/** How long a paused walk is watched for a frame that would move it, in ms. */
const WATCH_MS = 300;

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** The clip's track on the rig, as the file holds it. */
const RIG_TRACK = WALK_CYCLE.tracks.find(
  (track): track is ClipSampledTrack => track.kind === 'sampled' && track.target === 'rig:walker',
)!;

/** How far the clip moves the hip down at `t` ms, sampled from the file's own keys and easings. */
const hipAt = (t: number): number => sampleTrack<number>({
  kind: 'sampled',
  keys: RIG_TRACK.keys.map((key) => ({ t: key.t, value: (key.value as SkeletonPose).hip?.y ?? 0, easing: key.easing })),
}, t)!;

/** A node's corner as the document holds it, unrounded. */
const docCorner = (id: NodeId) => createWalkerScene().get(id)!.pose;
/** A corner rounded as the readout writes it. */
const rounded = (x: number, y: number) => [Math.round(x), Math.round(y)];
/** Where the body is drawn at `t` ms: it rides the hip whole, so it is the hip's distance below its document pose. */
const bodyAt = (t: number) => rounded(docCorner(ID.body).x, docCorner(ID.body).y + hipAt(t));

const wait = () => new Promise((resolve) => setTimeout(resolve, WATCH_MS));

/** The example, with readers for what it shows. Every control is found afresh on each use, in the timeline's pane. */
function mount() {
  const app = render(<Walk />);
  const timeline = app.getByRole('group', { name: 'Timeline' });
  const readout = app.getByRole('group', { name: 'Readout' });
  const position = () => within(timeline).getByRole('slider', { name: 'Playhead' });
  return {
    /** A figure of the readout, as the x and y it shows. */
    figure: (label: Figure) => within(readout).getByText(label).nextElementSibling!.textContent!.split(',').map(Number),
    /** The playhead, in ms, as the ruler holds it. */
    playhead: () => Number(position().getAttribute('aria-valuenow')),
    /** Waits for the transport's button to read `name`, which is what pressing it does next. */
    shows: (name: 'Play' | 'Pause') => within(timeline).findByRole('button', { name }),
    press: (name: 'Play' | 'Pause') => fireEvent.click(within(timeline).getByRole('button', { name })),
    scrub: (key: 'Home' | 'End' | 'PageUp') => fireEvent.keyDown(position(), { key }),
  };
}

it('plays the clip on a loop, moving the leg it shows and never the one the document holds', async () => {
  const app = mount();
  await app.shows('Pause');
  const leg = docCorner(ID.frontLeg);
  await expect.poll(() => app.figure('Leg shown')).not.toEqual(rounded(leg.x, leg.y));
  // The leg seen in several places, and the playhead seen to start the cycle over.
  const seen = new Set<string>();
  let last = -1;
  let wrapped = false;
  await expect.poll(() => {
    const t = app.playhead();
    if (t < last) wrapped = true;
    last = t;
    seen.add(app.figure('Leg shown').join());
    return wrapped && seen.size >= 3;
  }, { timeout: 5000 }).toBe(true);
  expect(app.figure('Leg committed')).toEqual(rounded(leg.x, leg.y));
  expect(app.figure('Body committed')).toEqual(rounded(docCorner(ID.body).x, docCorner(ID.body).y));
});

it('holds the pose where a pause stops it', async () => {
  const app = mount();
  await app.shows('Pause');
  await expect.poll(app.playhead).toBeGreaterThan(0);
  app.press('Pause');
  await app.shows('Play');
  await wait();
  const leg = app.figure('Leg shown');
  const t = app.playhead();
  await wait();
  expect(app.figure('Leg shown')).toEqual(leg);
  expect(app.playhead()).toBe(t);
});

it('shows the pose the clip gives the time it is scrubbed to, and writes none of it', async () => {
  const app = mount();
  await app.shows('Pause');
  // Past 0, so the scrub to 0 below is a move the ruler makes.
  await expect.poll(app.playhead).toBeGreaterThan(0);
  app.press('Pause');
  await app.shows('Play');

  app.scrub('Home');
  await expect.poll(app.playhead).toBe(0);
  await expect.poll(() => app.figure('Body shown')).toEqual(bodyAt(0));
  const start = app.figure('Leg shown');

  // A time between two keys.
  app.scrub('PageUp');
  await expect.poll(app.playhead).toBeGreaterThan(0);
  const t = app.playhead();
  await expect.poll(() => app.figure('Body shown')).toEqual(bodyAt(t));

  // The cycle's last key is its first pose, so the leg at the end is the leg at the start.
  app.scrub('End');
  await expect.poll(app.playhead).toBe(WALK_CYCLE.duration);
  await expect.poll(() => app.figure('Leg shown')).toEqual(start);

  const body = docCorner(ID.body);
  expect(app.figure('Body committed')).toEqual(rounded(body.x, body.y));
});

it('keeps the head and the feet on the canvas in a narrow frame, at the seam\'s least height', async () => {
  const app = render(<div style={{ width: 320, height: 540 }}><Walk /></div>);
  fireEvent.keyDown(app.getByRole('separator', { name: 'Resize canvas' }), { key: 'Home' });
  const canvas = app.container.querySelector('canvas')!;
  await expect.poll(() => canvas.getBoundingClientRect().height).toBe(160);
  const { width, height } = canvas.getBoundingClientRect();
  const view = walkView(width, height);
  /** The pixel at a world point, as `#rrggbb`. */
  const colorAt = (x: number, y: number) => {
    const at = viewWorldToScreen(view, { x, y });
    const dpr = canvas.width / width;
    return `#${[...pixelAt(canvas, Math.round(at.x * dpr), Math.round(at.y * dpr))].slice(0, 3)
      .map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  };
  const scene = createWalkerScene();
  const fillOf = (id: NodeId) => {
    const { paint } = scene.get(id)!.data.fill;
    return isSolidPaint(paint) ? paint.color : '';
  };
  const { x, y, width: w, height: h } = docCorner(ID.head);
  await expect.poll(() => colorAt(x + w / 2, y + h / 2)).toBe(fillOf(ID.head));
  // Clear of the shadow and the feet, the ground shows just under where they stand.
  const { y: ground } = docCorner(ID.ground);
  await expect.poll(() => colorAt(x - 40, ground + 5)).toBe(fillOf(ID.ground));
  for (const corner of [{ x: x + w / 2, y }, { x: x + w / 2, y: ground }]) {
    const at = viewWorldToScreen(view, corner);
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(width);
    expect(at.y).toBeGreaterThan(0);
    expect(at.y).toBeLessThan(height);
  }
});
