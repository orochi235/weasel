import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { WeaselProvider, viewWorldToScreen, worldPoseOf, type SceneCanvasApi, type View } from '@weasel-js/core';
import { lerpPoint } from '@weasel-js/geom';
import type { RecordedEvent, Recording } from '@weasel-js/replay';
import { ID, createFirstScene } from '../47-diagram/document';
import { ICONS } from '../47-diagram/icons';
import { baselineOf, playBack } from './baseline';
import { Replay, ReplayApp } from './Replay';
import { expectPanesFit } from '../37-views/testing/narrowFrame';

type At = { x: number; y: number };

/** How many moves a drag makes between its press and its release, and how far apart they are recorded, in ms. */
const MOVES = 10;
const FRAME_MS = 16;

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** The example on Stoat's first document, with the canvas's handle, ways to place a world point in the window, to
 *  drag on the canvas, and to read and press the bar. Every control is found afresh on each use. */
function mount() {
  const scene = createFirstScene();
  const handle: { canvas: SceneCanvasApi | null } = { canvas: null };
  const onCanvas = (canvas: SceneCanvasApi | null) => {
    handle.canvas = canvas;
  };
  const app = render(<WeaselProvider icons={ICONS}><ReplayApp scene={scene} onCanvas={onCanvas} /></WeaselProvider>);
  const canvas = (): SceneCanvasApi => {
    if (!handle.canvas?.element) throw new Error('The canvas has not mounted');
    return handle.canvas;
  };
  /** A world point in client pixels, through the canvas's rect and its view. */
  const client = (at: At): At => {
    const rect = canvas().element!.getBoundingClientRect();
    const screen = viewWorldToScreen(canvas().getView(), at);
    return { x: rect.left + screen.x, y: rect.top + screen.y };
  };
  /** Presses at `from`, moves in steps to `to`, and lets go, both in client pixels. Answers how many events it sent. */
  const drag = (from: At, to: At): number => {
    let sent = 0;
    const send = (type: string, at: At) => {
      canvas().element!.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
        button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: at.x, clientY: at.y,
      }));
      sent++;
    };
    send('pointerdown', from);
    for (let i = 1; i <= MOVES; i++) send('pointermove', lerpPoint(from, to, i / MOVES));
    send('pointerup', to);
    return sent;
  };
  const bar = () => app.getByRole('toolbar', { name: 'Replay' });
  const readout = () => app.getByRole('group', { name: 'Readout' });
  return {
    scene,
    canvas,
    client,
    drag,
    /** Resolves once the canvas has painted the document. */
    painted: () => expect.poll(() => handle.canvas?.getPaintedVersion() ?? 0).toBeGreaterThan(0),
    /** Whether a bar button runs: the kit marks one that refuses `disabled`, or `aria-disabled` with a reason. */
    enabled: (name: string) => {
      const b = within(bar()).queryByRole('button', { name }) as HTMLButtonElement | null;
      return b !== null && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    },
    press: (name: string) => fireEvent.click(within(bar()).getByRole('button', { name })),
    figure: (label: string) => within(readout()).getByText(label).nextElementSibling!.textContent,
  };
}

/** Start's center, and the point half its height below it, in world units: a drag between them stays on the page,
 *  clear of the group and the lane. */
function startDrag(scene: ReturnType<typeof createFirstScene>): { from: At; to: At } {
  const start = worldPoseOf(scene, ID.start)!;
  const from = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
  return { from, to: { x: from.x, y: from.y + start.height / 2 } };
}

/** A drag from `from` to `to`, client points, as a recorder keeps one: a press, its moves, and its release. */
function dragEvents(from: At, to: At): RecordedEvent[] {
  const press = { target: 'canvas', pointerType: 'mouse', pointerId: 1, button: 0 } as const;
  const events: RecordedEvent[] = [{ ...press, type: 'pointerdown', t: 0, buttons: 1, clientX: from.x, clientY: from.y }];
  for (let i = 1; i <= MOVES; i++) {
    const at = lerpPoint(from, to, i / MOVES);
    events.push({ type: 'pointermove', t: i * FRAME_MS, target: 'canvas', clientX: at.x, clientY: at.y });
  }
  events.push({ ...press, type: 'pointerup', t: (MOVES + 1) * FRAME_MS, buttons: 0, clientX: to.x, clientY: to.y });
  return events;
}

/** The app's drag of Start, recorded in code over the document as it stands now. */
function recordingOf(app: ReturnType<typeof mount>): Recording<View> {
  const { from, to } = startDrag(app.scene);
  return {
    version: 1,
    startedAt: new Date(0).toISOString(),
    viewport: { width: window.innerWidth, height: window.innerHeight },
    scene: baselineOf(app.scene, app.canvas()),
    events: dragEvents(app.client(from), app.client(to)),
  };
}

it('replays a recorded drag, moving the box by the drag and leaving one history entry', async () => {
  const app = mount();
  await app.painted();
  const before = worldPoseOf(app.scene, ID.start)!;
  const recording = recordingOf(app);
  await playBack(recording, app.scene, app.canvas(), { mode: 'flush' });

  // The drag's amount, read off the recording and taken into the world through the view.
  const first = recording.events[0]!;
  const last = recording.events[recording.events.length - 1]!;
  const { scale } = app.canvas().getView();
  const after = worldPoseOf(app.scene, ID.start)!;
  expect(after.x - before.x).toBeCloseTo((last.clientX! - first.clientX!) / scale.x);
  expect(after.y - before.y).toBeCloseTo((last.clientY! - first.clientY!) / scale.y);
  expect(app.scene.historyEntries()).toHaveLength(1);
});

it('replays a recording to the same poses each time, starting each from its baseline', async () => {
  const app = mount();
  await app.painted();
  const recording = recordingOf(app);
  const poses = () => app.scene.toJSON().nodes.map((node) => [node.id, node.pose]);

  await playBack(recording, app.scene, app.canvas(), { mode: 'flush' });
  const once = poses();
  await playBack(recording, app.scene, app.canvas(), { mode: 'flush' });
  expect(poses()).toEqual(once);
  // The second replay began from the baseline, which holds no history, not from where the first one ended.
  expect(app.scene.historyEntries()).toHaveLength(1);
});

it('counts in the readout the events a drag dispatched while recording', async () => {
  const app = mount();
  await app.painted();
  await expect.poll(() => app.enabled('Record')).toBe(true);
  app.press('Record');
  await expect.poll(() => app.enabled('Stop')).toBe(true);

  const { from, to } = startDrag(app.scene);
  const sent = app.drag(app.client(from), app.client(to));
  // Counted while the recording still runs, and the same once it stops.
  await expect.poll(() => app.figure('Events')).toBe(String(sent));
  expect(app.enabled('Stop')).toBe(true);
  app.press('Stop');
  await expect.poll(() => app.enabled('Record')).toBe(true);
  await expect.poll(() => app.figure('Events')).toBe(String(sent));
});

it('keeps the canvas and the history inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Replay />, 'Resize history');
});
