import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Recording, RecordingBaseline } from './recorder';
import { deserializeRecording } from './recordingIO';
import { createRecordingSession, type RecordingHost } from './session';

const RECORD_KEY = 'F9';

const SNAPSHOT: RecordingBaseline = {
  version: 2,
  scene: { version: 1, nodes: [] },
  view: { x: 4, y: 5, scale: { x: 2, y: 2 } },
};

function setup(over: Partial<RecordingHost> = {}) {
  const canvas = document.createElement('canvas');
  document.body.appendChild(canvas);
  const saved: Array<{ blob: Blob; filename: string }> = [];
  const host: RecordingHost = {
    snapshot: () => SNAPSHOT,
    restore: vi.fn(),
    profile: () => 'gesture-only',
    save: (blob, filename) => { saved.push({ blob, filename }); },
    pick: async () => null,
    changed: vi.fn(),
    failed: vi.fn(),
    ...over,
  };
  const session = createRecordingSession(host, { recordKey: RECORD_KEY, filePrefix: 'test-recording' });
  const detach = session.attach(() => canvas);
  const press = (): void => {
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 3, clientY: 4 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 3, clientY: 4 }));
  };
  return { canvas, host, session, saved, detach, press };
}

beforeEach(() => {
  // `flush` replay yields a frame between events.
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('recording session', () => {
  it('records the canvas between two toggles and saves a file holding the baseline', async () => {
    const t = setup();
    await t.session.toggle();
    expect(t.session.recording).toBe(true);
    t.press();
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: RECORD_KEY }));
    await t.session.toggle();
    expect(t.session.recording).toBe(false);
    expect(t.host.changed).toHaveBeenCalledTimes(2);

    expect(t.saved).toHaveLength(1);
    expect(t.saved[0].filename).toMatch(/^test-recording-.+\.json(\.gz)?$/);
    const rec = await deserializeRecording(t.saved[0].blob);
    expect(rec.events.map((e) => e.type)).toEqual(['pointerdown', 'pointerup']);
    expect(rec.scene).toEqual(SNAPSHOT);
  });

  it('spaces moves by the throttle it is given, 16 ms by default', async () => {
    const t = setup();
    const movesAt = async (throttleMs?: number | ((profile: string) => number | undefined)): Promise<number> => {
      const saved: Blob[] = [];
      const session = createRecordingSession({ ...t.host, save: (blob) => { saved.push(blob); } }, { ...(throttleMs === undefined ? {} : { throttleMs }) });
      const detach = session.attach(() => t.canvas);
      vi.spyOn(performance, 'now').mockReturnValue(0);
      await session.toggle();
      const send = (type: string, x: number) => t.canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, buttons: 1, clientX: x, clientY: 0 }));
      send('pointerdown', 0);
      for (const x of [1, 2, 3]) send('pointermove', x);
      send('pointerup', 3);
      vi.mocked(performance.now).mockRestore();
      await session.toggle();
      detach();
      const { events } = await deserializeRecording(saved[0]!);
      return events.filter((e) => e.type === 'pointermove').length;
    };
    expect(await movesAt(0)).toBe(3);
    expect(await movesAt()).toBe(1);
    // A function is asked with the profile at the start.
    const asked: string[] = [];
    expect(await movesAt((profile) => { asked.push(profile); return 0; })).toBe(3);
    expect(await movesAt(() => undefined)).toBe(1);
    expect(asked).toEqual(['gesture-only']);
  });

  it('plays a picked recording onto the canvas, after putting its baseline back', async () => {
    const recorded = setup();
    await recorded.session.toggle();
    recorded.press();
    await recorded.session.toggle();

    const order: string[] = [];
    const t = setup({
      pick: async () => recorded.saved[0].blob,
      restore: () => { order.push('restore'); },
    });
    t.canvas.addEventListener('pointerdown', () => order.push('pointerdown'));
    t.canvas.addEventListener('pointerup', () => order.push('pointerup'));
    const playing: boolean[] = [];
    vi.mocked(t.host.changed).mockImplementation(() => { playing.push(t.session.playing); });
    await t.session.play('flush');
    expect(order).toEqual(['restore', 'pointerdown', 'pointerup']);
    expect(playing).toEqual([true, false]);
  });

  it("runs what the host's restore returns once the replay ends, finished or stopped", async () => {
    const recorded = setup();
    await recorded.session.toggle();
    recorded.press();
    await recorded.session.toggle();

    const order: string[] = [];
    const t = setup({
      pick: async () => recorded.saved[0].blob,
      restore: () => () => { order.push('put back'); },
    });
    t.canvas.addEventListener('pointerup', () => order.push('pointerup'));
    await t.session.play('flush');
    expect(order).toEqual(['pointerup', 'put back']);

    order.length = 0;
    t.canvas.addEventListener('pointerdown', () => { void t.session.play(); }, { once: true });
    await t.session.play('flush');
    expect(order).toEqual(['put back']);
  });

  it('does nothing when the picker is dismissed', async () => {
    const t = setup();
    await t.session.play('flush');
    expect(t.host.restore).not.toHaveBeenCalled();
    expect(t.host.changed).not.toHaveBeenCalled();
  });

  it('clears playback state when the start notification throws', async () => {
    const t = setup({ pick: async () => new Blob() });
    vi.mocked(t.host.changed).mockImplementationOnce(() => { throw new Error('view disposed'); });

    await t.session.play('flush');
    expect(t.host.failed).toHaveBeenCalledWith('view disposed', 'play');
    expect(t.host.changed).toHaveBeenCalledTimes(2);
    expect(t.session.playing).toBe(false);
    await t.session.toggle();
    expect(t.session.recording).toBe(true);
    t.detach();
  });

  it('reports a file that is not a recording, and is ready to play again', async () => {
    const t = setup({ pick: async () => new Blob(['not json']) });
    await t.session.play('flush');
    expect(t.host.failed).toHaveBeenCalledOnce();
    expect(t.session.playing).toBe(false);
  });

  it('reports JSON that is not a recording by what it lacks, and replays none of it', async () => {
    const cases: Array<[string, RegExp]> = [
      ['{}', /no version 1 marker/],
      ['null', /no recording object/],
      ['{"version":1,"scene":null}', /no events list/],
      ['{"version":1,"events":[]}', /no scene/],
    ];
    for (const [text, why] of cases) {
      const t = setup({ pick: async () => new Blob([text]) });
      await t.session.play('flush');
      expect(t.host.failed).toHaveBeenCalledWith(expect.stringMatching(why), 'play');
      expect(t.host.restore).not.toHaveBeenCalled();
      expect(t.session.playing).toBe(false);
      t.detach();
    }
  });

  it('will not record while it plays, nor play while it records', async () => {
    const t = setup({ pick: vi.fn(async () => null) });
    await t.session.toggle();
    await t.session.play('flush');
    expect(t.host.pick).not.toHaveBeenCalled();
  });

  it('stops hearing the canvas when the surface goes away mid-recording', async () => {
    const t = setup();
    await t.session.toggle();
    t.detach();
    expect(t.session.recording).toBe(false);
    expect(t.saved).toHaveLength(0);
  });

  it('stops and saves a recording after the attached getter returns null', async () => {
    const t = setup();
    let surface: Element | null = t.canvas;
    const detach = t.session.attach(() => surface);
    try {
      await t.session.toggle();
      t.press();
      t.canvas.remove();
      surface = null;
      await t.session.toggle();
      expect(t.session.recording).toBe(false);
      expect(t.saved).toHaveLength(1);
      const recording = await deserializeRecording(t.saved[0].blob);
      expect(recording.events.map((event) => event.type)).toEqual(['pointerdown', 'pointerup']);
      await t.session.toggle();
      expect(t.session.recording).toBe(false);
    } finally {
      detach();
    }
  });

  it('drops a recording when its attachment is replaced', async () => {
    const t = setup();
    await t.session.toggle();
    t.session.attach(() => t.canvas);
    t.detach();
    expect(t.session.recording).toBe(false);
    expect(t.host.changed).toHaveBeenCalledTimes(2);
    expect(t.saved).toHaveLength(0);
  });

  it.each(['loading', 'playing'] as const)('stops a replay when its attachment is replaced while %s', async (phase) => {
    const recorded = setup();
    await recorded.session.toggle();
    recorded.press();
    await recorded.session.toggle();

    const t = setup({ pick: async () => recorded.saved[0].blob });
    const replace = () => {
      t.session.attach(() => document.createElement('canvas'));
      t.detach();
    };
    if (phase === 'loading') vi.mocked(t.host.changed).mockImplementationOnce(replace);
    else t.canvas.addEventListener('pointerdown', replace, { once: true });
    const released = vi.fn();
    t.canvas.addEventListener('pointerup', released);
    await t.session.play('flush');
    expect(t.host.restore).toHaveBeenCalledTimes(phase === 'loading' ? 0 : 1);
    expect(released).not.toHaveBeenCalled();
    expect(t.session.playing).toBe(false);
  });

  it.each(['removed', 'replaced'] as const)('skips replay when the target is %s during the file read', async (change) => {
    const recorded = setup();
    await recorded.session.toggle();
    recorded.press();
    await recorded.session.toggle();

    const t = setup({ pick: async () => recorded.saved[0].blob });
    let surface: Element | null = t.canvas;
    t.session.attach(() => surface);
    const pressed = vi.fn();
    t.canvas.addEventListener('pointerdown', pressed);
    const read = FileReader.prototype.readAsArrayBuffer;
    const reading = vi.spyOn(FileReader.prototype, 'readAsArrayBuffer').mockImplementationOnce(function (this: FileReader, blob) {
      read.call(this, blob);
      t.canvas.remove();
      surface = change === 'removed' ? null : document.body.appendChild(document.createElement('canvas'));
    });
    try {
      await t.session.play('flush');
      expect(reading).toHaveBeenCalled();
      expect(t.host.restore).not.toHaveBeenCalled();
      expect(pressed).not.toHaveBeenCalled();
      expect(t.session.playing).toBe(false);
    } finally {
      reading.mockRestore();
    }
  });

  /** A recording file of a press, then another press a minute on. */
  const LONG = (): Blob => {
    const press = (t: number) => ({ type: 'pointerdown', t, clientX: 1, clientY: 1, pointerId: 1, target: 'canvas' }) as const;
    const rec: Recording = { version: 1, startedAt: '', viewport: { width: 1, height: 1 }, scene: null, events: [press(0), press(60_000)] };
    return new Blob([JSON.stringify(rec)]);
  };

  it('stops a replay when the surface goes away, and is ready to play again', async () => {
    const t = setup({ pick: async () => LONG() });
    const presses = vi.fn();
    t.canvas.addEventListener('pointerdown', presses);
    const played = t.session.play('realtime');
    await vi.waitFor(() => expect(presses).toHaveBeenCalledOnce());
    t.detach();
    await played;
    expect(presses).toHaveBeenCalledOnce();
    expect(t.session.playing).toBe(false);
  });

  it('stops a replay on a second Play', async () => {
    const t = setup({ pick: vi.fn(async () => LONG()) });
    const played = t.session.play('realtime');
    await vi.waitFor(() => expect(t.session.playing).toBe(true));
    await t.session.play('realtime');
    await played;
    expect(t.session.playing).toBe(false);
    expect(t.host.pick).toHaveBeenCalledOnce();
  });

  it('reports a recording it cannot save', async () => {
    const t = setup({ snapshot: () => ({ ...SNAPSHOT, scene: { big: 1n } }) as unknown as RecordingBaseline });
    await t.session.toggle();
    await t.session.toggle();
    expect(t.saved).toHaveLength(0);
    expect(t.host.failed).toHaveBeenCalledWith(expect.stringMatching(/BigInt/), 'save');
    expect(t.session.recording).toBe(false);
  });
});

describe('recording session options', () => {
  it('names files "recording-…" and records every key when given neither option', async () => {
    const canvas = document.createElement('canvas');
    document.body.appendChild(canvas);
    const saved: string[] = [];
    const session = createRecordingSession({
      snapshot: () => null, restore: vi.fn(), profile: () => 'gesture-only',
      save: (_blob, filename) => { saved.push(filename); }, pick: async () => null, changed: vi.fn(), failed: vi.fn(),
    });
    expect(session.recordKey).toBeUndefined();
    session.attach(() => canvas);
    await session.toggle();
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9' }));
    await session.toggle();
    expect(saved[0]).toMatch(/^recording-.+\.json(\.gz)?$/);
  });
  it('plays nothing when a recording started while the file picker was open', async () => {
    const recorded = setup();
    await recorded.session.toggle();
    recorded.press();
    await recorded.session.toggle();

    let choose!: (blob: Blob) => void;
    const t = setup({ pick: () => new Promise<Blob>((resolve) => { choose = resolve; }) });
    const restore = vi.mocked(t.host.restore);
    const playing = t.session.play('flush');
    await t.session.toggle();
    choose(recorded.saved[0].blob);
    await playing;
    expect(restore).not.toHaveBeenCalled();
    expect(t.session.recording).toBe(true);
  });
  it('reports a baseline it cannot take, and is not recording', async () => {
    const t = setup({ snapshot: () => { throw new Error('unserializable node'); } });
    await t.session.toggle();
    expect(t.session.recording).toBe(false);
    expect(t.host.failed).toHaveBeenCalledWith('unserializable node', 'record');
  });
});

describe('recording session hosts and attachments', () => {
  it("takes a baseline from a class host's snapshot with the host as its receiver", async () => {
    class Host implements RecordingHost {
      readonly scene = SNAPSHOT;
      snapshot() { return this.scene; }
      restore = vi.fn();
      profile = () => 'gesture-only' as const;
      saved: Blob[] = [];
      save = (blob: Blob) => { this.saved.push(blob); };
      pick = async () => null;
      changed = vi.fn();
      failed = vi.fn();
    }
    const host = new Host();
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const session = createRecordingSession(host);
    session.attach(() => canvas);
    await session.toggle();
    await session.toggle();
    expect(host.failed).not.toHaveBeenCalled();
    expect((await deserializeRecording(host.saved[0])).scene).toEqual(SNAPSHOT);
  });

  it('reports a picker that fails, and is ready to play again', async () => {
    const t = setup({ pick: async () => { throw new Error('picker gone'); } });
    await t.session.play('flush');
    expect(t.host.failed).toHaveBeenCalledWith('picker gone', 'play');
    expect(t.session.playing).toBe(false);
  });

  it('plays the next pick while an earlier picker is pending and ignores its late result', async () => {
    const recorded = setup();
    await recorded.session.toggle();
    recorded.press();
    await recorded.session.toggle();
    const blob = recorded.saved[0].blob;
    let choose!: (file: Blob) => void;
    const pending = new Promise<Blob>((resolve) => { choose = resolve; });
    const pick = vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(blob);
    const t = setup({ pick });
    const first = t.session.play('flush');
    await t.session.play('flush');
    expect(pick).toHaveBeenCalledTimes(2);
    expect(t.host.restore).toHaveBeenCalledOnce();
    choose(blob);
    await first;
    expect(t.host.restore).toHaveBeenCalledOnce();
  });

  it('plays nothing picked for an attachment that has since ended, even on the same element', async () => {
    const recorded = setup();
    await recorded.session.toggle();
    recorded.press();
    await recorded.session.toggle();

    let choose!: (blob: Blob) => void;
    const t = setup({ pick: () => new Promise<Blob>((resolve) => { choose = resolve; }) });
    const playing = t.session.play('flush');
    t.detach();
    t.session.attach(() => t.canvas);
    choose(recorded.saved[0].blob);
    await playing;
    expect(t.host.restore).not.toHaveBeenCalled();
    expect(t.session.playing).toBe(false);
  });

  it("leaves a newer attachment alone when an older one's teardown runs", async () => {
    const t = setup();
    const other = document.body.appendChild(document.createElement('canvas'));
    t.session.attach(() => other);
    await t.session.toggle();
    t.detach();
    expect(t.session.recording).toBe(true);
    other.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await t.session.toggle();
    const rec = await deserializeRecording(t.saved[0].blob);
    expect(rec.events.map((e) => e.type)).toEqual(['pointerdown']);
  });

  it('leaves out the Record shortcut and keeps another shortcut on the same key', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const saved: Blob[] = [];
    const session = createRecordingSession({
      snapshot: () => null, restore: vi.fn(), profile: () => 'gesture-only',
      save: (blob) => { saved.push(blob); }, pick: async () => null, changed: vi.fn(), failed: vi.fn(),
    }, { recordKey: 'f9' });
    session.attach(() => canvas);
    await session.toggle();
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9' }));
    document.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'F9', shiftKey: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9', shiftKey: true }));
    document.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'F9' }));
    await session.toggle();
    expect((await deserializeRecording(saved[0])).events.map((e) => e.type)).toEqual(['keydown', 'keyup']);
  });
});
