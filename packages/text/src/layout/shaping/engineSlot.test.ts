import { afterEach, describe, expect, it } from 'vitest';
import { registerShaper, registeredShaper } from './shaperRegistry';
import { registerBidi, registeredBidi } from '../bidi/bidiRegistry';
import type { TextShaper } from './shaperSeam';
import type { BidiEngine } from '../bidi/bidiSeam';

const shaperA = {} as TextShaper;
const shaperB = {} as TextShaper;
const bidiA = {} as BidiEngine;
const bidiB = {} as BidiEngine;

afterEach(() => {
  registerShaper(null);
  registerBidi(null);
});

describe('registering a layout engine over another', () => {
  it('throws for a different shaper, and takes its place with replace', () => {
    registerShaper(shaperA);
    registerShaper(shaperA);
    expect(() => registerShaper(shaperB)).toThrow(/registerShaper: a different shaper is already registered/);
    expect(registeredShaper()).toBe(shaperA);
    registerShaper(shaperB, { replace: true });
    expect(registeredShaper()).toBe(shaperB);
  });

  it('throws for a different bidi engine, and takes its place with replace', () => {
    registerBidi(bidiA);
    expect(() => registerBidi(bidiB)).toThrow(/registerBidi: a different bidi engine/);
    registerBidi(bidiB, { replace: true });
    expect(registeredBidi()).toBe(bidiB);
  });

  it('takes a new engine quietly once the old one is released', () => {
    const off = registerShaper(shaperA);
    off();
    registerShaper(shaperB);
    expect(registeredShaper()).toBe(shaperB);
  });

  it('keeps an engine registered twice until both registrations release', () => {
    const first = registerBidi(bidiA);
    const second = registerBidi(bidiA);
    first();
    first();
    expect(registeredBidi()).toBe(bidiA);
    second();
    expect(registeredBidi()).toBeNull();
  });

  it("ignores an old holder's release once the engine was replaced", () => {
    const offA = registerShaper(shaperA);
    registerShaper(shaperB, { replace: true });
    const offA2 = registerShaper(shaperB);
    offA();
    expect(registeredShaper()).toBe(shaperB);
    offA2();
    expect(registeredShaper()).toBe(shaperB);
  });
});
