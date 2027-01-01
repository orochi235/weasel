import '@weasel-js/theme/tokens.css';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { WeaselProvider, useSceneAdapter, worldPoseOf } from '@weasel-js/core';
import { useMenuHost } from '@weasel-js/routing/react';
import { buildWeaselClipboardText } from '@weasel-js/editing';
import { lerpPoint, viewWorldToScreen, type View } from '@weasel-js/geom';
import { isApplePlatform } from '@weasel-js/gestures';
import { createInputRecorder, deserializeRecording, serializeRecording, type RecordedEvent, type Recording } from '@weasel-js/replay';
import { ID, createFirstScene } from '../47-diagram/document';
import { ICONS } from '../36-large/icons';
import { baselineOf, playBack, type ReplayTarget } from './baseline';
import { Replay, ReplayApp } from './Replay';
import { expectPanesFit } from '../37-views/testing/narrowFrame';

type At = { x: number; y: number };
type MenuHost = NonNullable<ReturnType<typeof useMenuHost>>;

/** Hands over the provider's menu host, which a right-click on the canvas opens its menus in. */
function MenuProbe({ onHost }: { onHost: (host: MenuHost | null) => void }) {
  onHost(useMenuHost());
  return null;
}

/** How many moves a drag makes between its press and its release, and how far apart they are recorded, in ms. */
const MOVES = 10;
const FRAME_MS = 16;
/** The pause the Stop replay test's tape opens with, in ms: far longer than the test runs. */
const PAUSE_MS = 60_000;

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** The example on Stoat's first document, with what its recorder records, ways to place a world point in the window, to
 *  drag on the canvas, and to read and press the bar. Every control is found afresh on each use. */
function mount() {
  const scene = createFirstScene();
  let read: () => ReplayTarget | null = () => null;
  const onTarget = (next: typeof read) => {
    read = next;
  };
  let menus: MenuHost | null = null;
  const example = (on: typeof scene) => (
    <WeaselProvider icons={ICONS}>
      <ReplayApp scene={on} onTarget={onTarget} />
      <MenuProbe onHost={(host) => { menus = host; }} />
    </WeaselProvider>
  );
  const app = render(example(scene));
  const target = (): ReplayTarget => {
    const now = read();
    if (!now?.canvas.element) throw new Error('The canvas has not mounted');
    return now;
  };
  const canvas = () => target().canvas;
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
  /** Double-clicks `at`, in client pixels. */
  const doubleClick = (at: At) => {
    for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup']) {
      canvas().element!.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true,
        button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: at.x, clientY: at.y,
      }));
    }
  };
  const bar = () => app.getByRole('toolbar', { name: 'Replay' });
  const readout = () => app.getByRole('group', { name: 'Readout' });
  const entry = (name: string) => within(app.getByRole('listbox', { name: 'History' })).getByRole('option', { name });
  /** A key on the canvas, held with Cmd, or Ctrl off a Mac, when `mod` is set. */
  const key = (name: string, code: string, mod = false) => {
    const held = mod ? { [isApplePlatform() ? 'metaKey' : 'ctrlKey']: true } : {};
    fireEvent.keyDown(canvas().element!, { key: name, code, ...held });
    fireEvent.keyUp(canvas().element!, { key: name, code, ...held });
  };
  const press = (name: string) => fireEvent.click(within(bar()).getByRole('button', { name }));
  const enabled = (name: string) => {
    const b = within(bar()).queryByRole('button', { name }) as HTMLButtonElement | null;
    return b !== null && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
  };
  return {
    scene,
    /** The provider's menu host. */
    menus: () => menus,
    target,
    canvas,
    entry,
    key,
    /** Hands the example another document. */
    show: (next: typeof scene) => app.rerender(example(next)),
    /** Records what `input` sends, then stops. */
    record: async (input: () => unknown) => {
      await expect.poll(() => enabled('Record')).toBe(true);
      press('Record');
      await expect.poll(() => enabled('Stop')).toBe(true);
      await input();
      press('Stop');
      await expect.poll(() => enabled('Replay')).toBe(true);
    },
    /** Replays the recording a frame an event, to its end. */
    replay: async () => {
      const frames = within(bar()).getByRole('checkbox', { name: 'A frame per event' }) as HTMLInputElement;
      if (!frames.checked) fireEvent.click(frames);
      press('Replay');
      await expect.poll(() => enabled('Stop replay')).toBe(true);
      await expect.poll(() => enabled('Record'), { timeout: 5000 }).toBe(true);
    },
    client,
    drag,
    doubleClick,
    /** The open label's editor, or `null`. */
    editor: () => app.container.querySelector('[contenteditable="true"]'),
    /** Resolves once the canvas has painted the document. */
    painted: () => expect.poll(() => read()?.canvas.getPaintedVersion() ?? 0).toBeGreaterThan(0),
    getBar: bar,
    /** Whether a bar button runs: the kit marks one that refuses `disabled`, or `aria-disabled` with a reason. */
    enabled,
    press,
    figure: (label: string) => within(readout()).getByText(label).nextElementSibling!.textContent,
  };
}

/** The text a copy of `ids` in `scene` writes to the system clipboard, as a canvas with a clipboard writes it; this
 *  example's canvas has none, so a paste of copied nodes comes from another. */
function copiedText(scene: ReturnType<typeof createFirstScene>, ids: readonly string[]): string {
  let text = '';
  function Copy() {
    const adapter = useSceneAdapter(scene);
    text = buildWeaselClipboardText(adapter.snapshotSelection!([...ids]).items);
    return null;
  }
  const copier = render(<Copy />);
  copier.unmount();
  return text;
}

/** A paste on the canvas carrying `fill`'s clipboard, as the browser sends one. */
function pasteOn(canvas: Element, fill: (data: DataTransfer) => void): void {
  const clipboardData = new DataTransfer();
  fill(clipboardData);
  canvas.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, composed: true, clipboardData }));
}

/** A small PNG, as a file pasted from the clipboard. */
async function pngFile(): Promise<File> {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  c.getContext('2d')!.fillRect(0, 0, 8, 8);
  const blob = await new Promise<Blob>((resolve) => c.toBlob((b) => resolve(b!), 'image/png'));
  return new File([blob], 'dot.png', { type: 'image/png' });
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
    scene: baselineOf(app.target()),
    events: dragEvents(app.client(from), app.client(to)),
  };
}

it('replays a recorded drag, moving the box by the drag and leaving one history entry', async () => {
  const app = mount();
  await app.painted();
  const before = worldPoseOf(app.scene, ID.start)!;
  const recording = recordingOf(app);
  await playBack(recording, app.target(), { mode: 'flush' });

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

  await playBack(recording, app.target(), { mode: 'flush' });
  const once = poses();
  await playBack(recording, app.target(), { mode: 'flush' });
  expect(poses()).toEqual(once);
  // The second replay began from the baseline, whose history is empty, not from where the first one ended.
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

it('replays an undo of an edit made before the recording', async () => {
  const app = mount();
  await app.painted();
  const opened = worldPoseOf(app.scene, ID.start)!;
  const { from, to } = startDrag(app.scene);
  app.drag(app.client(from), app.client(to));
  const moved = worldPoseOf(app.scene, ID.start)!;
  expect(moved.y).toBeGreaterThan(opened.y);
  await app.record(() => app.key('z', 'KeyZ', true));
  expect(worldPoseOf(app.scene, ID.start)).toEqual(opened);

  app.scene.redo();
  await app.replay();
  expect(worldPoseOf(app.scene, ID.start)).toEqual(opened);
});

it('replays a deletion of what was selected as the recording began', async () => {
  const app = mount();
  await app.painted();
  act(() => app.scene.setSelection([ID.start]));
  await app.record(() => app.key('Delete', 'Delete'));
  expect(app.scene.get(ID.start)).toBeUndefined();
  await app.replay();
  expect(app.scene.get(ID.start)).toBeUndefined();
});

it('replays a drag under the tool it was recorded with', async () => {
  const app = mount();
  await app.painted();
  const opened = worldPoseOf(app.scene, ID.start)!;
  const { from, to } = startDrag(app.scene);
  await expect.poll(() => app.target().tool()).toBe('select');
  await app.record(() => app.drag(app.client(from), app.client(to)));
  const moved = worldPoseOf(app.scene, ID.start)!;
  expect(moved).not.toEqual(opened);

  act(() => app.target().setTool('hand'));
  await app.replay();
  expect(app.target().tool()).toBe('select');
  expect(worldPoseOf(app.scene, ID.start)).toEqual(moved);
});

it('replays a drag begun inside an entered group on the child, as it was recorded', async () => {
  const app = mount();
  await app.painted();
  act(() => app.target().entered.enter(ID.group));
  const group = worldPoseOf(app.scene, ID.group)!;
  const work = worldPoseOf(app.scene, ID.work)!;
  const from = { x: work.x + work.width / 2, y: work.y + work.height / 2 };
  const to = { x: from.x + work.width / 4, y: from.y };
  await app.record(() => app.drag(app.client(from), app.client(to)));
  const moved = worldPoseOf(app.scene, ID.work)!;
  expect(moved.x).toBeGreaterThan(work.x);
  expect(worldPoseOf(app.scene, ID.group)).toEqual(group);

  act(() => app.target().entered.leaveAll());
  await app.replay();
  expect(app.target().entered.get()).toBe(ID.group);
  expect(worldPoseOf(app.scene, ID.work)).toEqual(moved);
  expect(worldPoseOf(app.scene, ID.group)).toEqual(group);
});

it('replays Transform Again with the transform in effect as the recording began, not one made since', async () => {
  const app = mount();
  await app.painted();
  act(() => app.scene.setSelection([ID.start]));
  app.key('ArrowRight', 'ArrowRight');
  const nudged = worldPoseOf(app.scene, ID.start)!;
  await app.record(() => app.key('d', 'KeyD', true));
  const repeated = worldPoseOf(app.scene, ID.start)!;
  expect(repeated.x).toBeGreaterThan(nudged.x);
  expect(repeated.y).toBe(nudged.y);

  app.key('ArrowUp', 'ArrowUp');
  await app.replay();
  expect(worldPoseOf(app.scene, ID.start)).toEqual(repeated);
});

it('opens no context menu on a right-click, since a row chosen in one would be lost to a recording', async () => {
  const app = mount();
  await app.painted();
  expect(app.menus()).not.toBeNull();
  const start = worldPoseOf(app.scene, ID.start)!;
  const at = app.client({ x: start.x + start.width / 2, y: start.y + start.height / 2 });
  const element = app.canvas().element!;
  const right = { bubbles: true, cancelable: true, clientX: at.x, clientY: at.y, button: 2 };
  element.dispatchEvent(new PointerEvent('pointerdown', { ...right, buttons: 2, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  element.dispatchEvent(new PointerEvent('pointerup', { ...right, buttons: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
  element.dispatchEvent(new MouseEvent('contextmenu', { ...right, buttons: 0 }));
  // Time for anything the press scheduled.
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(app.menus()!.current()).toBeNull();
});

it('holds the canvas while a replay plays: a live drag, wheel and Delete change nothing under it', async () => {
  const app = mount();
  await app.painted();
  const recorded = recordingOf(app);
  // A pause before the drag, which the live input lands in.
  const paused = { ...recorded, events: recorded.events.map((e) => ({ ...e, t: e.t + 600 })) };
  const later = worldPoseOf(app.scene, ID.later)!;
  const replayed = playBack(paused, app.target(), { mode: 'realtime' });
  await new Promise((resolve) => setTimeout(resolve, 200));
  const view = app.canvas().getView();
  const from = { x: later.x + later.width / 2, y: later.y + later.height / 2 };
  app.drag(app.client(from), app.client({ x: from.x + 40, y: from.y }));
  app.canvas().element!.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120, clientX: app.client(from).x, clientY: app.client(from).y }));
  act(() => app.scene.setSelection([ID.done]));
  app.key('Delete', 'Delete');
  await replayed;

  expect(worldPoseOf(app.scene, ID.later)).toEqual(later);
  expect(app.scene.get(ID.done)).toBeDefined();
  expect(app.canvas().getView()).toEqual(view);
  // The recorded drag still played, over its own baseline.
  expect(app.scene.historyEntries()).toHaveLength(1);
});

it('stops a replay from its Stop replay button, by click and by key', async () => {
  const app = mount();
  await app.painted();
  const { from, to } = startDrag(app.scene);
  await expect.poll(() => app.enabled('Record')).toBe(true);
  app.press('Record');
  await expect.poll(() => app.enabled('Stop')).toBe(true);
  // The recorder stamps events on `performance.now`: a minute added while the drag is recorded opens the tape with a
  // minute's pause, which no stop under load misses, where a real wait would have to be sat through and could be.
  const real = performance.now.bind(performance);
  const skew = vi.spyOn(performance, 'now').mockImplementation(() => real() + PAUSE_MS);
  try {
    app.drag(app.client(from), app.client(to));
    app.press('Stop');
  } finally {
    skew.mockRestore();
  }
  await expect.poll(() => app.enabled('Replay')).toBe(true);
  const opened = createFirstScene();
  const startAt = () => worldPoseOf(app.scene, ID.start);

  for (const how of ['click', 'key'] as const) {
    app.press('Replay');
    await expect.poll(() => app.enabled('Stop replay')).toBe(true);
    // In the pause before the drag: the baseline is back, and the drag has not played.
    await expect.poll(() => startAt()).toEqual(worldPoseOf(opened, ID.start));
    const stop = within(app.getBar()).getByRole('button', { name: 'Stop replay' });
    // Real input, as a person gives it: the replay holds every other key and every press on the canvas.
    if (how === 'click') await userEvent.click(stop);
    else {
      stop.focus();
      await userEvent.keyboard('{Enter}');
    }
    // A stop that missed leaves the replay waiting out its pause, and Replay does not come back.
    await expect.poll(() => app.enabled('Replay'), { timeout: 5000 }).toBe(true);
    expect(startAt()).toEqual(worldPoseOf(opened, ID.start));
  }
});

it('replays a paste of copied nodes, with the clipboard it carried', async () => {
  const app = mount();
  await app.painted();
  const text = copiedText(app.scene, [ID.start]);
  const count = () => app.scene.toJSON().nodes.length;
  const opened = count();
  await expect.poll(() => app.enabled('Record')).toBe(true);
  app.press('Record');
  await expect.poll(() => app.enabled('Stop')).toBe(true);
  pasteOn(app.canvas().element!, (data) => data.setData('text/plain', text));
  await expect.poll(count).toBeGreaterThan(opened);
  const pasted = count();
  app.press('Stop');
  await expect.poll(() => app.enabled('Replay')).toBe(true);
  await expect.poll(() => app.figure('Events')).toBe('1');

  act(() => app.scene.undo());
  expect(count()).toBe(opened);
  await app.replay();
  await expect.poll(count).toBe(pasted);
});

it('replays a pasted image, from the recording and from the file it is saved as', async () => {
  const app = mount();
  await app.painted();
  const count = () => app.scene.toJSON().nodes.length;
  const opened = count();
  const file = await pngFile();
  const recording: Recording<View> = {
    version: 1, startedAt: new Date(0).toISOString(), viewport: { width: window.innerWidth, height: window.innerHeight },
    scene: baselineOf(app.target()),
    events: [{ type: 'paste', t: 0, target: 'canvas', items: [{ kind: 'file', type: file.type, name: file.name, file }] }],
  };
  await playBack(recording, app.target(), { mode: 'flush' });
  await expect.poll(count).toBe(opened + 1);

  act(() => app.scene.undo());
  expect(count()).toBe(opened);
  const loaded = await deserializeRecording(await serializeRecording(recording)) as Recording<View>;
  await playBack(loaded, app.target(), { mode: 'flush' });
  await expect.poll(count).toBe(opened + 1);
});

/** What Start's label says. */
function startLabel(scene: ReturnType<typeof createFirstScene>): string {
  const label = scene.toJSON().nodes.find((node) => node.parent === ID.start && node.data !== undefined && 'text' in node.data);
  return (label!.data as { text: string }).text;
}

/** Opens Start's label by a double-click and types `keys` in it, as a person does. */
async function typeInStart(app: ReturnType<typeof mount>, keys: string): Promise<void> {
  app.doubleClick(app.client(startDrag(app.scene).from));
  await expect.poll(app.editor).not.toBeNull();
  await userEvent.keyboard(keys);
  await expect.poll(app.editor).toBeNull();
}

it('replays a label typed while recording, and one typed and then given up with Escape', async () => {
  const app = mount();
  await app.painted();
  const opened = startLabel(app.scene);
  await app.record(() => typeInStart(app, '{End}ed{Backspace}{Shift>}{Enter}{/Shift}now{Enter}'));
  expect(startLabel(app.scene)).toBe(`${opened}e\nnow`);
  act(() => app.scene.undo());
  expect(startLabel(app.scene)).toBe(opened);
  await app.replay();
  expect(startLabel(app.scene)).toBe(`${opened}e\nnow`);
  expect(app.editor()).toBeNull();

  act(() => app.scene.undo());
  await app.record(() => typeInStart(app, '{End}lost{Escape}'));
  await app.replay();
  expect(startLabel(app.scene)).toBe(opened);
});

it('replays a typed label from the file its recording is saved as', async () => {
  const app = mount();
  await app.painted();
  const opened = startLabel(app.scene);
  const element = () => app.canvas().element;
  const recorder = createInputRecorder<View>({ canvas: element, surface: element });
  recorder.start({ snapshotScene: () => baselineOf(app.target()) });
  await typeInStart(app, '{End} here{Enter}');
  const file = await serializeRecording(recorder.stop());
  expect(startLabel(app.scene)).toBe(`${opened} here`);

  act(() => app.scene.undo());
  expect(startLabel(app.scene)).toBe(opened);
  await playBack(await deserializeRecording(file) as Recording<View>, app.target(), { mode: 'realtime' });
  await expect.poll(() => startLabel(app.scene)).toBe(`${opened} here`);
});

it('holds the history while a recording runs, and lets it go after', async () => {
  const app = mount();
  await app.painted();
  const { from, to } = startDrag(app.scene);
  await app.record(() => {
    app.drag(app.client(from), app.client(to));
    fireEvent.click(app.entry('Earliest retained state'));
    fireEvent.keyDown(app.entry('Earliest retained state'), { key: 'Enter' });
    expect(app.scene.canUndo()).toBe(true);
  });
  fireEvent.click(app.entry('Earliest retained state'));
  await expect.poll(() => app.scene.canUndo()).toBe(false);
});

it('starts a new recorder for another document, and leaves the first alone', async () => {
  const app = mount();
  await app.painted();
  const drag = (scene: typeof app.scene) => {
    const { from, to } = startDrag(scene);
    app.drag(app.client(from), app.client(to));
  };
  await app.record(() => drag(app.scene));
  const first = worldPoseOf(app.scene, ID.start)!;

  const second = createFirstScene();
  app.show(second);
  await expect.poll(() => app.enabled('Replay')).toBe(false);
  await expect.poll(() => app.target().scene).toBe(second);
  await app.record(() => drag(second));
  const moved = worldPoseOf(second, ID.start)!;
  second.undo();
  await app.replay();
  expect(worldPoseOf(second, ID.start)).toEqual(moved);
  expect(worldPoseOf(app.scene, ID.start)).toEqual(first);
  expect(app.scene.historyEntries()).toHaveLength(1);
});

it('keeps the canvas and the history inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Replay />, 'Resize history');
});
