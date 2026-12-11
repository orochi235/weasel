import type { AudioEngine } from '@weasel-js/audio';
import { describe, expect, it } from 'vitest';
import { renderEngineStereo } from './renderEngine';
import { rms } from './spectrum';

const RATE = 48000;
const silent = (): void => {};

describe('renderEngineStereo', () => {
  it('refuses a later.at outside the render instead of never running it', async () => {
    await expect(renderEngineStereo(0.1, silent, RATE, {}, { at: 0.2, run: silent }))
      .rejects.toThrow(RangeError);
    await expect(renderEngineStereo(0.1, silent, RATE, {}, { at: -0.01, run: silent }))
      .rejects.toThrow(RangeError);
  });

  it('runs a later.at inside the worklet hold’s quantum during that hold', async () => {
    let ran = false;
    const [left] = await renderEngineStereo(0.1, silent, RATE, { synthVoices: 'worklet' }, {
      at: 0,
      run: (e) => { ran = true; e.playNote({ pitch: 440, when: e.now() }); },
    });
    expect(ran).toBe(true);
    expect(rms(left)).toBeGreaterThan(0.01);
  });

  it('finishes the render and rejects with the error of a later.run that throws', async () => {
    const boom = new Error('boom');
    await expect(renderEngineStereo(0.1, silent, RATE, {}, { at: 0.05, run: () => { throw boom; } }))
      .rejects.toBe(boom);
  });

  it('finishes the render and disposes the engine when a later.run in the worklet hold throws', async () => {
    const boom = new Error('boom');
    const seen: AudioEngine[] = [];
    await expect(renderEngineStereo(0.1, silent, RATE, { synthVoices: 'worklet' }, {
      at: 0,
      run: (e) => { seen.push(e); throw boom; },
    })).rejects.toBe(boom);
    expect(seen.map((e) => e.disposed())).toEqual([true]);
  });
});
