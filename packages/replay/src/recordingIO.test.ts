import { describe, expect, it } from 'vitest';
import { deserializeRecording, serializeRecording } from './recordingIO';
import type { Recording } from './recorder';

const sample: Recording = {
  version: 1,
  startedAt: '2026-05-16T19:30:00.000Z',
  profile: 'gesture-only',
  viewport: { width: 1200, height: 800 },
  scene: null,
  events: [
    { type: 'pointerdown', t: 0, clientX: 10, clientY: 20, target: 'canvas' },
    { type: 'pointermove', t: 17, clientX: 12, clientY: 22, target: 'canvas' },
    { type: 'pointerup', t: 50, clientX: 14, clientY: 24, target: 'canvas' },
  ],
};

describe('recordingIO', () => {
  it('serializeRecording produces a gzipped blob with gzip magic bytes', async () => {
    const blob = await serializeRecording(sample);
    expect(blob.type).toBe('application/gzip');
    const bytes = await new Promise<Uint8Array>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
    expect(bytes[0]).toBe(0x1f);
    expect(bytes[1]).toBe(0x8b);
    // Should be smaller than the JSON for this many repeated keys.
    const jsonSize = JSON.stringify(sample).length;
    expect(bytes.byteLength).toBeLessThan(jsonSize);
  });

  it('round-trips a recording through serialize → deserialize', async () => {
    const blob = await serializeRecording(sample);
    const back = await deserializeRecording(blob);
    expect(back).toEqual(sample);
  });

  it('deserializeRecording accepts a plain-JSON blob (backward compat)', async () => {
    const plain = new Blob([JSON.stringify(sample)], { type: 'application/json' });
    const back = await deserializeRecording(plain);
    expect(back).toEqual(sample);
  });

  it('deserializeRecording refuses a baseline scene replay could not restore, and an event with no time', async () => {
    const read = (rec: unknown) => deserializeRecording(new Blob([JSON.stringify(rec)], { type: 'application/json' }));
    for (const scene of [{}, { version: 2, scene: {} }, { version: 1, scene: {}, view: {} }]) {
      await expect(read({ ...sample, scene })).rejects.toThrow('not an input recording');
    }
    await expect(read({ ...sample, events: [{ type: 'keydown', key: 'a' }] })).rejects.toThrow('not an input recording');
    const kept = { ...sample, scene: { version: 2, scene: { nodes: [] }, view: { x: 0, y: 0, zoom: 1 } } };
    expect(await read(kept)).toEqual(kept);
    const tooled = { ...sample, scene: { ...kept.scene, tool: 'rect' } };
    expect(await read(tooled)).toEqual(tooled);
    await expect(read({ ...sample, scene: { ...kept.scene, tool: 3 } })).rejects.toThrow('not an input recording');
    for (const mode of [{ id: 'path-edit', target: 'p' }, { id: 'free-transform' }]) {
      const moded = { ...sample, scene: { ...kept.scene, mode } };
      expect(await read(moded)).toEqual(moded);
    }
    for (const mode of [null, 'path-edit', {}, { id: 'path-edit', target: 3 }]) {
      await expect(read({ ...sample, scene: { ...kept.scene, mode } })).rejects.toThrow('not an input recording');
    }
  });

  it('deserializeRecording reads the replay state a baseline may carry, and refuses malformed parts of it', async () => {
    const read = (rec: unknown) => deserializeRecording(new Blob([JSON.stringify(rec)], { type: 'application/json' }));
    const base = { version: 2, scene: { nodes: [] }, view: { x: 0, y: 0, zoom: 1 } };
    const full = {
      ...sample,
      scene: {
        ...base, returnTool: null, enteredGroup: 'g', anchors: [0, 3], symmetry: null, prefs: { 'view.snapping': { grid: true } },
        history: { scene: 'f', history: {} },
        guides: [{ id: 'a', axis: 'x', offset: 4 }, { id: 'b', axis: 'y', offset: -2, span: { min: 0, max: 9 } }],
      },
    };
    expect(await read(full)).toEqual(full);
    for (const history of [[], ['undo'], 'stack', 0, false, null]) {
      const withHistory = { ...full, scene: { ...full.scene, history } };
      expect(await read(withHistory)).toEqual(withHistory);
    }
    for (const bad of [
      { returnTool: 3 }, { enteredGroup: {} }, { symmetry: 1 }, { anchors: [-1] }, { anchors: [0.5] }, { prefs: [] },
      { guides: [{ id: 'a', axis: 'z', offset: 0 }] }, { guides: [{ id: 'a', axis: 'x' }] }, { guides: [{ id: 'a', axis: 'x', offset: 0, span: {} }] },
    ]) {
      await expect(read({ ...sample, scene: { ...base, ...bad } })).rejects.toThrow('not an input recording');
    }
  });

  it('deserializeRecording reads what Transform Again remembered, or nothing, and refuses a malformed memory', async () => {
    const read = (rec: unknown) => deserializeRecording(new Blob([JSON.stringify(rec)], { type: 'application/json' }));
    const base = { version: 2, scene: { nodes: [] }, view: { x: 0, y: 0, zoom: 1 } };
    for (const transformAgain of [
      null,
      { transform: { kind: 'translate', dx: 4, dy: 0 }, subject: ['a'] },
      {
        transform: { kind: 'duplicate', dx: 4, dy: 0 }, subject: ['c'],
        placements: [{ transform: { kind: 'duplicate', dx: 4, dy: 0 }, poses: [['c', { x: 4, y: 0 }]] }, { transform: { kind: 'duplicate', dx: 4, dy: 0 }, poses: null }],
      },
    ]) {
      const kept = { ...sample, scene: { ...base, transformAgain } };
      expect(await read(kept)).toEqual(kept);
    }
    for (const transformAgain of [
      'translate', { subject: ['a'] }, { transform: {}, subject: ['a'] }, { transform: { kind: 'rotate' }, subject: [1] },
      { transform: { kind: 'duplicate' }, subject: [], placements: [{ transform: { kind: 'duplicate' }, poses: [[1, {}]] }] },
    ]) {
      await expect(read({ ...sample, scene: { ...base, transformAgain } })).rejects.toThrow('not an input recording');
    }
  });

  it('deserializeRecording reads a baseline of no tool, a selection, and tool options, and refuses malformed ones', async () => {
    const read = (rec: unknown) => deserializeRecording(new Blob([JSON.stringify(rec)], { type: 'application/json' }));
    const base = { version: 2, scene: { nodes: [] }, view: { x: 0, y: 0, zoom: 1 } };
    const full = { ...sample, scene: { ...base, tool: null, selection: ['a', 'b'], toolOptions: { polygon: { sides: 5 }, shared: {} } } };
    expect(await read(full)).toEqual(full);
    for (const bad of [{ selection: 'a' }, { selection: [1] }, { toolOptions: [] }, { toolOptions: { polygon: 5 } }]) {
      await expect(read({ ...sample, scene: { ...base, ...bad } })).rejects.toThrow('not an input recording');
    }
  });

  it('deserializeRecording reads a baseline whose scene and view are not objects, which the host owns', async () => {
    const read = (rec: unknown) => deserializeRecording(new Blob([JSON.stringify(rec)], { type: 'application/json' }));
    const zoomOnly = { ...sample, scene: { version: 2, scene: 'rect(0,0,10,10)', view: 2 } };
    expect(await read(zoomOnly)).toEqual(zoomOnly);
  });

  it('deserializeRecording refuses an event whose fields replay would misread, saying which', async () => {
    const read = (event: unknown) =>
      deserializeRecording(new Blob([JSON.stringify({ ...sample, events: [sample.events[0], event] })], { type: 'application/json' }));
    const down = { type: 'pointerdown', t: 0, clientX: 1, clientY: 2, target: 'canvas' };
    await expect(read({ ...down, clientX: null, clientY: null })).rejects.toThrow('its event 2 has no position');
    await expect(read({ ...down, ctrlKey: 'false' })).rejects.toThrow('ctrlKey that is not true or false');
    await expect(read({ ...down, buttons: '1' })).rejects.toThrow('its event 2 has a buttons that is not a number');
    await expect(read({ ...down, pointerType: 3 })).rejects.toThrow('its event 2 has a pointerType that is not text');
    await expect(read({ ...down, target: undefined })).rejects.toThrow('its event 2 has no target');
    await expect(read({ type: 'keyup', t: 0, target: 'document' })).rejects.toThrow('its event 2 has no key');
    expect((await read({ type: 'keyup', t: 0, key: 'a', target: 'document' })).events).toHaveLength(2);
  });

  it('deserializeRecording reads the canvas origin, and refuses one it cannot', async () => {
    const read = (rec: unknown) => deserializeRecording(new Blob([JSON.stringify(rec)], { type: 'application/json' }));
    expect((await read({ ...sample, origin: { left: 4, top: 8 } })).origin).toEqual({ left: 4, top: 8 });
    await expect(read({ ...sample, origin: { left: 4 } })).rejects.toThrow('it has no canvas origin a replay can read');
  });

  it('requires recording metadata while accepting legacy empty timestamps', async () => {
    const read = (recording: unknown) => deserializeRecording(new Blob([JSON.stringify(recording)]));
    await expect(read({ ...sample, startedAt: undefined })).rejects.toThrow('start timestamp');
    await expect(read({ ...sample, startedAt: 0 })).rejects.toThrow('start timestamp');
    await expect(read({ ...sample, profile: 'unknown' })).rejects.toThrow('known profile');
    await expect(read({ ...sample, startedAt: '' })).resolves.toMatchObject({ startedAt: '' });
  });

  it('deserializeRecording reads a viewport saved as w/h', async () => {
    const old = { ...sample, viewport: { w: 1200, h: 800 } };
    const back = await deserializeRecording(new Blob([JSON.stringify(old)], { type: 'application/json' }));
    expect(back).toEqual(sample);
  });

  it('deserializeRecording rejects a corrupt gzip once, leaving no rejection unhandled', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => { unhandled.push(reason); };
    process.on('unhandledRejection', onUnhandled);
    try {
      const corrupt = new Blob([new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 1, 2, 3, 4, 5, 6, 7, 8, 9])]);
      await expect(deserializeRecording(corrupt)).rejects.toThrow();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('deserializeRecording handles a much larger payload (real-ish size)', async () => {
    const big: Recording = {
      ...sample,
      events: Array.from({ length: 5000 }, (_, i) => ({
        type: 'pointermove' as const,
        t: i * 16,
        clientX: 100 + (i % 200),
        clientY: 100 + ((i * 7) % 200),
        target: 'canvas' as const,
      })),
    };
    const blob = await serializeRecording(big);
    const back = await deserializeRecording(blob);
    expect(back.events).toHaveLength(5000);
    expect(back.events[2500].clientX).toBe(big.events[2500].clientX);
    // Compression should produce a substantial reduction for repetitive data.
    const jsonSize = JSON.stringify(big).length;
    expect(blob.size).toBeLessThan(jsonSize / 3);
  });

  it.each([
    ['null', null],
    ['a number', 3],
    ['an unknown type', { type: 'click', t: 0, target: 'canvas' }],
    ['no type', { t: 0, target: 'canvas' }],
  ])('deserializeRecording refuses an event that is %s, naming which', async (_, event) => {
    const plain = new Blob([JSON.stringify({ ...sample, events: [sample.events[0], event] })]);
    await expect(deserializeRecording(plain)).rejects.toThrow('This file is not an input recording: its event 2 is not');
  });
});
