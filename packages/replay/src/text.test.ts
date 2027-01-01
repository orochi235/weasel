/** Text typed in the canvas's text editor, recorded as what each edit holds and written back by a replay. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  registerSurfaceTextEditor, type SurfaceTextContent, type SurfaceTextEditor, type SurfaceTextEnd,
} from '@weasel-js/routing';
import { createInputRecorder, type RecordedEvent, type Recording } from './recorder';
import { deserializeRecording, serializeRecording } from './recordingIO';
import { replayRecording } from './replay';

const held = (text: string): SurfaceTextContent => ({ runs: [{ text }], selection: { start: text.length, end: text.length } });
const textOf = (c: SurfaceTextContent): string => c.runs.map((r) => r.text).join('');
const press = (canvas: Element, type = 'pointerdown', x = 0) =>
  canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 0, pointerId: 1 }));

/** A stand-in editor over `canvas`: `nodes` its text by id. An edit takes `mount` ms to be shown. */
function fakeEditor(canvas: Element, nodes: Record<string, string>, mount = 0) {
  let open: { node: string; session: object } | null = null;
  let draft = '';
  let shownAt = 0;
  const end = (how: SurfaceTextEnd): void => {
    if (!open) return;
    const { node } = open;
    if (how === 'commit') nodes[node] = draft;
    open = null;
    handle.ended(node, how);
  };
  const shown = () => open !== null && performance.now() >= shownAt;
  const editor: SurfaceTextEditor = {
    serves: (s) => s === canvas,
    open: () => open,
    read: () => (shown() ? held(draft) : null),
    write(content) {
      if (!shown()) return false;
      draft = textOf(content);
      handle.changed();
      return true;
    },
    start(node) {
      if (open?.node === node || !Object.hasOwn(nodes, node)) return;
      end('commit');
      open = { node, session: {} };
      draft = nodes[node]!;
      shownAt = performance.now() + mount;
      handle.changed();
    },
    end,
  };
  const handle = registerSurfaceTextEditor(editor);
  return { ...editor, nodes, type: (text: string) => editor.write(held(text)), dispose: handle.dispose };
}

let canvas: HTMLCanvasElement;
let editors: { dispose(): void }[] = [];
const over = (nodes: Record<string, string>, mount = 0) => {
  const made = fakeEditor(canvas, nodes, mount);
  editors.push(made);
  return made;
};
beforeEach(() => { canvas = document.body.appendChild(document.createElement('canvas')); });
afterEach(() => {
  for (const e of editors) e.dispose();
  editors = [];
  document.body.innerHTML = '';
});

function record(act: () => void, surface: () => EventTarget | null = () => canvas): RecordedEvent[] {
  const recorder = createInputRecorder({ canvas: () => canvas, surface });
  recorder.start();
  act();
  return recorder.stop().events;
}
const recordingOf = (events: RecordedEvent[]): Recording => ({
  version: 1, startedAt: '', viewport: { width: 0, height: 0 }, scene: null, events,
});
const play = (events: RecordedEvent[], signal?: AbortSignal) =>
  replayRecording(recordingOf(events), { canvas, mode: 'flush', ...(signal ? { signal } : {}) });
const shape = (events: RecordedEvent[]) => events.map((e) =>
  (e.type === 'text' ? `${e.node}:${e.end ?? textOf(e.content!)}` : e.type));

describe('text typed in the canvas editor', () => {
  it('is recorded as what the edit holds after each change, then how it ended', () => {
    const editor = over({ a: 'old' });
    const events = record(() => {
      editor.start('a');
      editor.type('n');
      editor.type('ne');
      editor.end('commit');
    });
    expect(shape(events)).toEqual(['a:old', 'a:n', 'a:ne', 'a:commit']);
  });

  it('replays through a saved file into the edit its input opens, and commits', async () => {
    const editor = over({ a: 'old' });
    const open = () => editor.start('a');
    canvas.addEventListener('pointerdown', open);
    const events = record(() => {
      press(canvas);
      press(canvas, 'pointerup');
      editor.type('new');
      editor.end('commit');
    });
    expect(editor.nodes.a).toBe('new');
    editor.nodes.a = 'old';
    const back = await deserializeRecording(await serializeRecording(recordingOf(events)));
    expect(back.events).toEqual(events);
    await play(back.events);
    expect(editor.nodes.a).toBe('new');
    expect(editor.open()).toBeNull();
  });

  it('replays a canceled edit to the text it began from', async () => {
    const editor = over({ a: 'old' });
    await play(record(() => {
      editor.start('a');
      editor.type('new');
      editor.end('cancel');
    }));
    expect(editor.nodes.a).toBe('old');
  });

  it('waits for the editor to be shown', async () => {
    const live = over({ a: 'old' });
    const events = record(() => {
      live.start('a');
      live.type('new');
      live.end('commit');
    });
    live.dispose();
    const slow = over({ a: 'old' }, 60);
    await play(events);
    expect(slow.nodes.a).toBe('new');
  });

  it('writes into the edit a replayed press opens on a node made anew, whatever its id', async () => {
    const editor = over({});
    let made = 0;
    canvas.addEventListener('pointerdown', () => {
      const id = `n${++made}`;
      editor.nodes[id] = '';
      editor.start(id);
    });
    const events = record(() => {
      press(canvas);
      press(canvas, 'pointerup');
      editor.type('label');
      editor.end('commit');
    });
    delete editor.nodes.n1;
    await play(events);
    expect(editor.nodes).toEqual({ n2: 'label' });
  });

  it('keeps each text to its node when one input closes an edit and opens the next', async () => {
    const editor = over({ a: 'a', b: 'b' });
    canvas.addEventListener('pointerdown', (e) => editor.start(e.clientX < 10 ? 'a' : 'b'));
    const events = record(() => {
      press(canvas, 'pointerdown', 0);
      press(canvas, 'pointerup', 0);
      editor.type('A');
      press(canvas, 'pointerdown', 20);
      press(canvas, 'pointerup', 20);
      editor.type('B');
      editor.end('commit');
    });
    Object.assign(editor.nodes, { a: 'a', b: 'b' });
    await play(events);
    expect(editor.nodes).toEqual({ a: 'A', b: 'B' });
  });

  it('records an edit already open as the recording starts, and replays it with nothing to open it', async () => {
    const editor = over({ a: 'old' });
    editor.start('a');
    editor.type('half');
    const events = record(() => editor.end('commit'));
    expect(shape(events)).toEqual(['a:half', 'a:commit']);
    editor.nodes.a = 'old';
    await play(events);
    expect(editor.nodes.a).toBe('half');
  });

  it('commits an edit the recording ended inside, and one a stop cuts short', async () => {
    const editor = over({ a: 'old' });
    const events = record(() => {
      editor.start('a');
      editor.type('half');
      editor.type('whole');
    });
    editor.end('cancel');
    await play(events);
    expect(editor.nodes.a).toBe('whole');
    editor.nodes.a = 'old';
    const stop = new AbortController();
    await replayRecording(recordingOf(events), {
      canvas, mode: 'flush', signal: stop.signal, onEvent: (_e, i) => { if (i === 2) stop.abort(); },
    });
    expect(editor.nodes.a).toBe('half');
  });

  it('opens the edit again when something else ended it mid-replay', async () => {
    const editor = over({ a: 'old' });
    const events = record(() => {
      editor.start('a');
      editor.type('n');
      editor.type('new');
      editor.end('commit');
    });
    editor.nodes.a = 'old';
    await replayRecording(recordingOf(events), {
      canvas, mode: 'flush', onEvent: (_e, i) => { if (i === 2) editor.end('cancel'); },
    });
    expect(editor.nodes.a).toBe('new');
  });

  it('plays the rest of a recording where no editor is mounted', async () => {
    const live = over({ a: 'old' });
    const events = record(() => {
      live.start('a');
      live.type('new');
      live.end('commit');
      press(canvas);
      press(canvas, 'pointerup');
    });
    live.dispose();
    let downs = 0;
    canvas.addEventListener('pointerdown', () => { downs++; });
    await play(events);
    expect(downs).toBe(1);
  });

  it('leaves out a press that places the caret, on a recorder that hears the whole document', () => {
    const editor = over({ a: 'old' });
    const overlay = document.body.appendChild(document.createElement('div'));
    overlay.setAttribute('contenteditable', 'true');
    const events = record(() => {
      editor.start('a');
      press(overlay);
      press(overlay, 'pointerup');
      editor.type('new');
    }, () => document);
    expect(shape(events)).toEqual(['a:old', 'a:new']);
  });

  it('refuses a file whose text event a replay could not write', async () => {
    const read = (event: object) => deserializeRecording(new Blob([JSON.stringify(recordingOf([
      { type: 'text', t: 0, target: 'other', ...event } as unknown as RecordedEvent,
    ]))]));
    const content = held('a');
    await expect(read({ node: 'a', content })).resolves.toBeDefined();
    await expect(read({ node: 'a', end: 'commit' })).resolves.toBeDefined();
    for (const bad of [
      { content }, { node: 'a' }, { node: 'a', end: 'later' }, { node: 'a', content, end: 'commit' },
      { node: 'a', content: { ...content, runs: [{}] } }, { node: 'a', content: { ...content, selection: { start: 2, end: 1 } } },
      { node: 'a', content: { ...content, style: 'bold' } }, { node: 'a', content: { ...content, holder: 1 } },
    ]) await expect(read(bad)).rejects.toThrow('not an input recording');
  });
});
