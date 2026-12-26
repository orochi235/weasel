import { describe, expect, it } from 'vitest';
import { createNoteKernel } from '../voiceKernel';
import type { ToProcessor } from './protocol';
import { createVoiceMixer, endedMessage } from './voiceMixer';

const RATE = 48000;
const BLOCK = 128;

function run(mixer: ReturnType<typeof createVoiceMixer>, blocks: number, from = 0) {
  const left = new Float32Array(blocks * BLOCK);
  const right = new Float32Array(blocks * BLOCK);
  const ended: { id: number; block: number }[] = [];
  for (let b = 0; b < blocks; b += 1) {
    const at = b * BLOCK;
    for (const id of mixer.render(left.subarray(at, at + BLOCK), right.subarray(at, at + BLOCK), from + at)) {
      ended.push({ id, block: b });
    }
  }
  return { left, right, ended };
}

const note = (over: Partial<Extract<ToProcessor, { kind: 'note' }>> = {}): ToProcessor => ({
  kind: 'note', id: 1, at: 0, level: 1, pan: 0, rate: 1, detune: 0,
  patch: { pitch: 440, duration: 20, envelope: { attack: 1, release: 5 } },
  ...over,
});

describe('createVoiceMixer', () => {
  it('reports a voice ended in the quantum that held its last sample', () => {
    // 12 ms at 32 kHz is 384 frames, exactly: the third quantum's last frame is the note's last.
    const mixer = createVoiceMixer(32000);
    mixer.receive(note({ patch: { pitch: 440, duration: 12, envelope: { attack: 0, release: 0 } } }), 0);
    expect(run(mixer, 4).ended).toEqual([{ id: 1, block: 2 }]);
    expect(mixer.size()).toBe(0);
  });

  it('marks a voice cut on the frame it was to begin as unheard, and one that played as heard', () => {
    const mixer = createVoiceMixer(RATE, { limit: 1, steal: 'oldest' });
    const held = { pitch: 440, envelope: { attack: 0, release: 0 } };
    mixer.receive(note({ id: 1, at: 0.001, patch: held }), 0);
    mixer.receive(note({ id: 2, at: 0.001, patch: held }), 0);
    expect([...mixer.render(new Float32Array(BLOCK), new Float32Array(BLOCK), 0)]).toEqual([1]);
    expect(endedMessage(mixer, 1)).toEqual({ kind: 'ended', id: 1, unheard: true });
    mixer.receive({ kind: 'stop', id: 2, at: 0 }, BLOCK);
    expect([...mixer.render(new Float32Array(BLOCK), new Float32Array(BLOCK), BLOCK)]).toEqual([2]);
    expect(endedMessage(mixer, 2)).toEqual({ kind: 'ended', id: 2 });
  });

  it('starts a voice on the frame its time names, in the middle of a block', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note({ at: 300 / RATE }), 0);
    const { left } = run(mixer, 4);
    expect(left.subarray(0, 301).every((v) => v === 0)).toBe(true);
    expect(left.subarray(301, 400).some((v) => v !== 0)).toBe(true);
  });

  it('starts a voice booked between frames on the first frame after its time, as a source node does', () => {
    const mixer = createVoiceMixer(RATE);
    const flat = { pitch: 440, envelope: { attack: 0, release: 0 }, wave: 'square' as const };
    mixer.receive(note({ at: 300.4 / RATE, patch: flat }), 0);
    const { left } = run(mixer, 4);
    expect(left.subarray(0, 301).every((v) => v === 0)).toBe(true);
    expect(left.subarray(301, 400).some((v) => v !== 0)).toBe(true);
  });

  it('cuts a voice on the first frame at or after the cut, so a cut a fraction past its start leaves it a frame', () => {
    const mixer = createVoiceMixer(RATE);
    const flat = { pitch: 440, envelope: { attack: 0, release: 0 }, wave: 'square' as const };
    mixer.receive(note({ id: 1, at: 300 / RATE, patch: flat }), 0);
    mixer.receive({ kind: 'cut', id: 1, at: 300.25 / RATE }, 0);
    // Three blocks: the third holds frame 301, and `endedMessage` reads the block that ended it.
    const { left, ended } = run(mixer, 3);
    expect(left.subarray(301).every((v) => v === 0)).toBe(true);
    expect(ended.map((e) => e.id)).toEqual([1]);
    expect(endedMessage(mixer, 1)).toEqual({ kind: 'ended', id: 1 });
  });

  it('pans a centered voice equally, at the kernel times its level and √½', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note({ level: 0.5 }), 0);
    const { left, right } = run(mixer, 4);
    const kernel = new Float32Array(4 * BLOCK);
    createNoteKernel({ pitch: 440, duration: 20, envelope: { attack: 1, release: 5 } }, RATE).render(kernel);
    for (let i = 0; i < kernel.length; i += 1) {
      expect(left[i]).toBeCloseTo(kernel[i] * 0.5 * Math.SQRT1_2, 6);
      expect(right[i]).toBeCloseTo(left[i], 6);
    }
  });

  it('pans hard left and hard right', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note({ pan: -1 }), 0);
    mixer.receive(note({ id: 2, pan: 1, patch: { pitch: 660, duration: 20 } }), 0);
    const { left, right } = run(mixer, 2);
    const kernel = new Float32Array(2 * BLOCK);
    createNoteKernel({ pitch: 440, duration: 20, envelope: { attack: 1, release: 5 } }, RATE).render(kernel);
    for (let i = 0; i < kernel.length; i += 1) expect(left[i]).toBeCloseTo(kernel[i], 6);
    expect(right.some((v) => v !== 0)).toBe(true);
  });

  it('ramps a level linearly to its end time', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive({ ...note(), patch: { pitch: 1, duration: 1000, envelope: { attack: 0 } } } as ToProcessor, 0);
    // A 1 Hz sine is nearly flat over a few blocks, so the output is the level.
    mixer.receive({ kind: 'level', id: 1, value: 0, end: (4 * BLOCK) / RATE }, 0);
    const flat = new Float32Array(8 * BLOCK);
    createNoteKernel({ pitch: 1, duration: 1000, envelope: { attack: 0 } }, RATE).render(flat);
    const { left } = run(mixer, 8);
    for (const i of [0, BLOCK, 2 * BLOCK, 3 * BLOCK]) {
      expect(left[i]).toBeCloseTo(flat[i] * Math.SQRT1_2 * (1 - i / (4 * BLOCK)), 6);
    }
    expect(left.subarray(4 * BLOCK).every((v) => v === 0)).toBe(true);
  });

  it('stops a voice at its stop time and reports it ended in that block', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note({ patch: { pitch: 440 } }), 0);
    mixer.receive({ kind: 'stop', id: 1, at: 200 / RATE }, 0);
    const { left, ended } = run(mixer, 4);
    expect(left.subarray(100, 200).some((v) => v !== 0)).toBe(true);
    expect(left.subarray(200).every((v) => v === 0)).toBe(true);
    expect(ended).toEqual([{ id: 1, block: 1 }]);
    expect(mixer.size()).toBe(0);
  });

  it('never sounds a voice stopped before it starts', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note({ at: 1000 / RATE }), 0);
    mixer.receive({ kind: 'stop', id: 1, at: 0 }, 0);
    const { left, ended } = run(mixer, 10);
    expect(left.every((v) => v === 0)).toBe(true);
    expect(ended).toEqual([{ id: 1, block: 0 }]);
  });

  it('reports a voice ended once its release is out', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note(), 0);
    // 20 ms gate + 5 ms release = 1200 frames: the tenth block.
    const { ended } = run(mixer, 12);
    expect(ended.map((e) => e.id)).toEqual([1]);
    expect(ended[0].block).toBe(Math.floor(1200 / BLOCK));
  });

  it('releases a held voice from where it is', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note({ patch: { pitch: 440, envelope: { attack: 1, release: 5 } } }), 0);
    run(mixer, 4);
    mixer.receive({ kind: 'release', id: 1 }, 4 * BLOCK);
    const { left, ended } = run(mixer, 4, 4 * BLOCK);
    expect(left.subarray(0, 100).some((v) => v !== 0)).toBe(true);
    expect(left.subarray(240).every((v) => v === 0)).toBe(true);
    expect(ended.map((e) => e.id)).toEqual([1]);
  });

  it('hands a full bus over on the exact frame the next voice starts', () => {
    const mixer = createVoiceMixer(RATE, { limit: 1, steal: 'oldest' });
    const held = { pitch: 440, envelope: { attack: 0 } };
    mixer.receive(note({ pan: -1, patch: held }), 0);
    mixer.receive(note({ id: 2, at: 200 / RATE, pan: 1, patch: held }), 0);
    const { left, right, ended } = run(mixer, 4);
    expect(left.subarray(190, 200).some((v) => v !== 0)).toBe(true);
    // Hard right leaves a cosine's rounding on the left.
    expect(left.subarray(200).every((v) => Math.abs(v) < 1e-6)).toBe(true);
    expect(right.subarray(201, 210).some((v) => v !== 0)).toBe(true);
    expect(ended).toEqual([{ id: 1, block: 1 }]);
  });

  it('cuts no one for a voice that starts on the frame another ends', () => {
    const mixer = createVoiceMixer(RATE, { limit: 2, steal: 'oldest' });
    const held = { pitch: 440, envelope: { attack: 0 } };
    mixer.receive(note({ patch: held }), 0);
    // 10 ms with no release: frames 0 to 479.
    mixer.receive(note({ id: 2, patch: { pitch: 440, duration: 10, envelope: { release: 0 } } }), 0);
    mixer.receive(note({ id: 3, at: 480 / RATE, patch: held }), 0);
    expect(run(mixer, 8).ended.map((e) => e.id)).toEqual([2]);
  });

  it('cuts by level under quietest, the earlier begun on a tie', () => {
    const held = { pitch: 440, envelope: { attack: 0 } };
    const stolen = (levels: number[]) => {
      const mixer = createVoiceMixer(RATE, { limit: levels.length, steal: 'quietest' });
      levels.forEach((level, i) => mixer.receive(note({ id: i + 1, level, patch: held }), 0));
      mixer.receive(note({ id: 9, at: 300 / RATE, patch: held }), 0);
      return run(mixer, 4).ended.map((e) => e.id);
    };
    expect(stolen([0.5, 0.2, 0.9])).toEqual([2]);
    expect(stolen([0.5, 0.5, 0.9])).toEqual([1]);
  });

  it('reports a voice started over slots only node voices hold, and holds the next to it', () => {
    const mixer = createVoiceMixer(RATE, { limit: 1, steal: 'oldest' });
    const held = { pitch: 440, envelope: { attack: 0 } };
    mixer.receive({ kind: 'hold', id: 7, at: 0, until: Infinity }, 0);
    mixer.receive(note({ patch: held }), 0);
    mixer.receive(note({ id: 2, at: (BLOCK * 1.5) / RATE, patch: held }), 0);
    expect(run(mixer, 1).ended).toEqual([]);
    expect([...mixer.over]).toEqual([1]);
    expect(run(mixer, 1, BLOCK).ended.map((e) => e.id)).toEqual([1]);
    expect([...mixer.over]).toEqual([2]);
    run(mixer, 1, 2 * BLOCK);
    expect([...mixer.over]).toEqual([]);
  });

  it('answers kept to a steal for a voice that has started, and takes one for a voice still to come', () => {
    const mixer = createVoiceMixer(RATE);
    const held = { pitch: 440, envelope: { attack: 0 } };
    for (const id of [1, 2]) mixer.receive(note({ id, patch: held }), 0);
    mixer.receive(note({ id: 3, at: 1, patch: held }), 0);
    run(mixer, 1);
    expect(mixer.receive({ kind: 'cut', id: 1, at: 0, by: 2 }, BLOCK)).toEqual({ kind: 'kept', id: 1, by: 2, at: 0 });
    expect(mixer.receive({ kind: 'cut', id: 1, at: 0.5, by: 3 }, BLOCK)).toBeUndefined();
    expect(run(mixer, 1, BLOCK).ended).toEqual([]);
  });

  it('drops an earlier cut when it answers kept to a later one, as a cut replaces any before it', () => {
    const mixer = createVoiceMixer(RATE);
    const held = { pitch: 440, envelope: { attack: 0 } };
    for (const id of [1, 2]) mixer.receive(note({ id, patch: held }), 0);
    mixer.receive(note({ id: 3, at: 1, patch: held }), 0);
    run(mixer, 1);
    expect(mixer.receive({ kind: 'cut', id: 1, at: 0.01, by: 3 }, BLOCK)).toBeUndefined();
    expect(mixer.receive({ kind: 'cut', id: 1, at: 0.005, by: 2 }, BLOCK)).toEqual({ kind: 'kept', id: 1, by: 2, at: 0.005 });
    // The engine records no cut now, so neither may the processor: voice 1 plays past 10 ms.
    for (let b = 1; b < 8; b += 1) expect(run(mixer, 1, b * BLOCK).ended).toEqual([]);
  });

  it('keeps a cut apart from a stop: a later stop leaves the cut, and a withdrawn cut leaves the stop', () => {
    const held = { pitch: 440, envelope: { attack: 0, release: 0 } };
    const endOf = (events: ToProcessor[]): number => {
      const mixer = createVoiceMixer(RATE);
      mixer.receive(note({ id: 1, patch: held }), 0);
      for (const e of events) mixer.receive(e, 0);
      for (let block = 0; block < 100; block += 1) {
        if (mixer.render(new Float32Array(BLOCK), new Float32Array(BLOCK), block * BLOCK).length > 0) return block;
      }
      return Infinity;
    };
    const at = (block: number) => (block * BLOCK) / RATE;
    expect(endOf([{ kind: 'cut', id: 1, at: at(3) }, { kind: 'stop', id: 1, at: at(8) }])).toBe(2);
    expect(endOf([{ kind: 'stop', id: 1, at: at(8) }, { kind: 'cut', id: 1, at: at(3) }])).toBe(2);
    expect(endOf([{ kind: 'stop', id: 1, at: at(8) }, { kind: 'cut', id: 1, at: at(3) }, { kind: 'cut', id: 1, at: null }])).toBe(7);
    expect(endOf([{ kind: 'cut', id: 1, at: at(3) }, { kind: 'cut', id: 1, at: null }])).toBe(Infinity);
    expect(endOf([{ kind: 'cut', id: 1, at: at(3) }, { kind: 'cut', id: 1, at: at(5) }])).toBe(4);
  });

  it('renders into arrays it keeps, so a block that ends nothing allocates none', () => {
    const mixer = createVoiceMixer(RATE);
    const left = new Float32Array(BLOCK);
    const right = new Float32Array(BLOCK);
    expect(mixer.render(left, right, 0)).toBe(mixer.render(left, right, BLOCK));
  });

  it('drops every voice on dispose', () => {
    const mixer = createVoiceMixer(RATE);
    mixer.receive(note(), 0);
    mixer.receive({ kind: 'dispose' }, 0);
    expect(mixer.size()).toBe(0);
    expect(run(mixer, 2).left.every((v) => v === 0)).toBe(true);
  });
});
