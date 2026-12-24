import { expect, it } from 'vitest';
import { createFilterEffect } from '../effects';
import { createFakeProcessor } from './fakeProcessor';
import { createFakeAudioContext, createFakeMediaElement } from './fakeAudioContext';
import { installFakeWorklet } from './fakeWorklet';
import { stubWorkerGlobals } from './fakeWorker';
import { testNode } from './graphHarness';
import { centroid, peaks, powerSpectrum } from './spectrum';
import { workletHarness } from './workletHarness';

it('preserves prototype-named ports and disconnects them on disposal', () => {
  const fixture = testNode(createFakeAudioContext(), ['__proto__']);
  expect(Object.hasOwn(fixture.inputs, '__proto__')).toBe(true);
  fixture.def.dispose?.();
  expect(fixture.output.connectedFrom).toHaveLength(0);
});

it('rejects reused graph port names', () => {
  expect(() => testNode(createFakeAudioContext(), ['in', 'in'])).toThrow('Duplicate input port');
});

it('rejects routing an element again after replacing its context', async () => {
  const ctx = createFakeAudioContext();
  const element = createFakeMediaElement();
  ctx.createMediaElementSource(element);
  await ctx.close();
  expect(() => createFakeAudioContext().createMediaElementSource(element)).toThrow();
});

it('rejects a clip shorter than the spectrum window', () => {
  expect(() => powerSpectrum(new Float32Array(1200).fill(1), 48000)).toThrow(RangeError);
});

it('weighs the centroid by DC power', () => {
  const spectrum = { power: Float64Array.of(4, 0, 4), binHz: 10 };
  expect(centroid(spectrum)).toBe(10);
});

it('detects peaks at the upper edge', () => {
  const spectrum = { power: Float64Array.of(4, 0, 4), binHz: 10 };
  expect(peaks(spectrum, 1)).toEqual([20]);
});

it('restores absent properties after worker and worklet stubs', () => {
  const properties = [
    { target: globalThis, key: 'Worker' },
    { target: globalThis, key: 'Blob' },
    { target: globalThis, key: 'AudioWorkletNode' },
    { target: URL, key: 'createObjectURL' },
    { target: URL, key: 'revokeObjectURL' },
  ].map(({ target, key }) => ({ target, key, descriptor: Object.getOwnPropertyDescriptor(target, key) }));
  try {
    for (const { target, key } of properties) Reflect.deleteProperty(target, key);
    stubWorkerGlobals().restore();
    const ctx = createFakeAudioContext();
    installFakeWorklet(ctx).restore();
    expect('audioWorklet' in ctx).toBe(false);
    // Own properties: vitest's `URL` subclasses another, whose statics `in` would still find.
    for (const { target, key } of properties) expect(Object.hasOwn(target, key), key).toBe(false);
  } finally {
    for (const { target, key, descriptor } of properties) {
      if (descriptor) Object.defineProperty(target, key, descriptor);
      else Reflect.deleteProperty(target, key);
    }
  }
});

it('restores worklet globals when engine creation fails', async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'AudioWorkletNode');
  try {
    await expect(workletHarness({ voiceLimit: 0 })).rejects.toThrow();
    expect(Object.getOwnPropertyDescriptor(globalThis, 'AudioWorkletNode')).toEqual(before);
  } finally {
    if (before) Object.defineProperty(globalThis, 'AudioWorkletNode', before);
    else Reflect.deleteProperty(globalThis, 'AudioWorkletNode');
  }
});

it('advances the worklet clock by the exact run duration', async () => {
  const h = await workletHarness({});
  try {
    await h.run(30);
    expect(h.ctx.currentTime).toBeCloseTo(0.03, 10);
  } finally {
    h.restore();
  }
});

it('starts past bookings at the present clock and preserves elapsed playback when rates change', () => {
  const ctx = createFakeAudioContext();
  ctx.state = 'running';
  ctx._advance(1000);
  const source = ctx.createBufferSource();
  source.buffer = { duration: 10 };
  source.start(0);
  ctx._advance(4000);
  source.playbackRate.value = 0;
  ctx._advance(5000);
  expect(source.ended).toBe(false);
  source.playbackRate.value = 2;
  ctx._advance(2999);
  expect(source.ended).toBe(false);
  ctx._advance(1);
  expect(source.ended).toBe(true);
});

it('plays back toward the start after reversing', () => {
  const ctx = createFakeAudioContext();
  ctx.state = 'running';
  const source = ctx.createBufferSource();
  source.buffer = { duration: 10 };
  source.start();
  ctx._advance(4000);
  source.playbackRate.value = -2;
  ctx._advance(1999);
  expect(source.ended).toBe(false);
  ctx._advance(1);
  expect(source.ended).toBe(true);
});

it('keeps the scheduler armed beside an insert fade', async () => {
  const h = await workletHarness({ insertFadeMs: 100 });
  try {
    const booked: number[] = [];
    h.engine.schedule(120, (when) => booked.push(when));
    h.engine.bus('sfx').inserts.add(createFilterEffect(h.engine.context, { frequency: 800 }));
    await h.run(25);
    expect(booked).toEqual([120]);
  } finally {
    h.restore();
  }
});

it('renders only completed worklet blocks', async () => {
  const h = await workletHarness({});
  try {
    h.engine.playNote({ pitch: 440, when: 2 });
    h.stall(1);
    expect(h.processor().sounding()).toEqual([]);
    h.stall(2);
    expect(h.processor().sounding()).toEqual([1]);
  } finally {
    h.restore();
  }
});

it('clears disposed worklet voices', async () => {
  const h = await workletHarness({});
  try {
    h.engine.playNote({ pitch: 440 });
    h.stall(25);
    expect(h.processor().sounding()).toEqual([1]);
    h.engine.dispose();
    h.stall(25);
    expect(h.processor().sounding()).toEqual([]);
  } finally {
    h.restore();
  }
});

it('attaches a new processor at the current clock', async () => {
  const h = await workletHarness({});
  try {
    h.ctx._advance(1000);
    h.engine.playNote({ pitch: 440, duration: 10 });
    const processor = createFakeProcessor(h.ctx, h.node());
    h.ctx._advance(1);
    processor.render();
    expect(processor.sounding()).toEqual([]);
    h.ctx._advance(3);
    processor.render();
    expect(processor.sounding()).toEqual([1]);
  } finally {
    h.restore();
  }
});

it('keeps worklet voices when given an options object with extra fields', async () => {
  const options = { voiceLimit: 2, synthVoices: 'nodes' } as const;
  const h = await workletHarness(options);
  try {
    h.engine.playNote({ pitch: 440 });
    h.stall(25);
    expect(h.processor().sounding()).toEqual([1]);
  } finally {
    h.restore();
  }
});
