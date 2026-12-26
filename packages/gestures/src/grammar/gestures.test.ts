import { describe, it, expect } from 'vitest';
import { GESTURE_DESCRIPTORS, acceptsArgValue, getGestureDescriptor, type GestureName } from './gestures';

describe('GESTURE_DESCRIPTORS', () => {
  it('declares every gesture name exactly once', () => {
    const names = GESTURE_DESCRIPTORS.map((d) => d.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('click has a target slot and no arg', () => {
    const d = getGestureDescriptor('click');
    expect(d.hasTarget).toBe(true);
    expect(d.arg).toBeUndefined();
  });

  it('wheel has a target and a direction arg with default "*"', () => {
    const d = getGestureDescriptor('wheel');
    expect(d.hasTarget).toBe(true);
    expect(d.arg?.name).toBe('direction');
    expect(d.arg?.values).toEqual(['up', 'down', '*']);
    expect(d.arg?.default).toBe('*');
  });

  it('pinch has a target and an in/out direction arg with default "*"', () => {
    const d = getGestureDescriptor('pinch');
    expect(d.hasTarget).toBe(true);
    expect(d.arg?.name).toBe('direction');
    expect(d.arg?.values).toEqual(['in', 'out', '*']);
    expect(d.arg?.default).toBe('*');
  });

  it('keyDown has no target and a free-form key arg', () => {
    const d = getGestureDescriptor('keyDown');
    expect(d.hasTarget).toBe(false);
    expect(d.arg?.name).toBe('key');
    expect(d.arg?.values).toBe('free');
  });

  it('contextMenu has a target slot and no arg', () => {
    const d = getGestureDescriptor('contextMenu');
    expect(d.hasTarget).toBe(true);
    expect(d.arg).toBeUndefined();
  });

  it('multiTouch and multiTouchTap have no target and a fingers arg of any count of 2 or more', () => {
    for (const name of ['multiTouch', 'multiTouchTap'] as const) {
      const d = getGestureDescriptor(name);
      expect(d.hasTarget).toBe(false);
      expect(d.arg?.name).toBe('fingers');
      expect(d.arg?.values).toBe('count');
    }
  });

  it('a count arg takes a canonical whole number of 2 or more, and nothing else', () => {
    const arg = getGestureDescriptor('multiTouch').arg!;
    for (const v of ['2', '10', '11', '40']) expect(acceptsArgValue(arg, v), v).toBe(true);
    for (const v of ['0', '1', '02', '+3', '-2', '2.0', '2e1', ' 3', '3 ', '', 'two']) expect(acceptsArgValue(arg, v), v).toBe(false);
  });

  it('drag has a target slot and a button arg defaulting to primary', () => {
    const d = getGestureDescriptor('drag');
    expect(d.hasTarget).toBe(true);
    expect(d.arg).toEqual({ name: 'button', values: ['primary', 'middle', 'secondary', '*'], default: 'primary' });
  });

  it('getGestureDescriptor throws on unknown name', () => {
    expect(() => getGestureDescriptor('bogus' as GestureName)).toThrow(/unknown gesture/i);
  });

  it('keyHeld is registered with the same shape as keyDown/keyUp', () => {
    expect(getGestureDescriptor('keyHeld')).toEqual({
      name: 'keyHeld',
      hasTarget: false,
      arg: { name: 'key', values: 'free' },
    });
  });
});
