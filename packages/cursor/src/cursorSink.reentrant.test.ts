import { describe, expect, it } from 'vitest';
import { createCursorSink } from './cursorSink';
import { createPaintedCursorState } from './paintedCursorState';

describe('a style write that runs host code', () => {
  /** An element that runs `onSet` after each assignment of `cursor`, as a custom element observing its `style` does. */
  function observed(initial: string, onSet: (value: string) => void) {
    let value = initial;
    return { style: { get cursor() { return value; }, set cursor(v: string) { value = v; onSet(v); } } };
  }
  const css = (value: string) => ({ kind: 'css', css: value }) as const;
  const grab = css('grab');

  it('lets a clear from inside the probe stand, with no base', () => {
    let once = true;
    const painted = createPaintedCursorState();
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('help', (v) => {
      if (v === 'grab' && once) { once = false; sink!.setOverride(null); }
    });
    sink = createCursorSink({ element: () => el, painted: () => painted });
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('help');
    expect(painted.getOverride()).toBeNull();
  });

  it('lets a clear from inside the probe stand, with a base', () => {
    let armed = false;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('', (v) => {
      if (v === 'grab' && armed) { armed = false; sink!.setOverride(null); }
    });
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase({ kind: 'css', css: 'crosshair' });
    armed = true;
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('crosshair');
  });

  it('never takes the value a probe was trying for what the element showed', () => {
    let once = true;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('help', (v) => {
      if (v === 'grab' && once) { once = false; sink!.setOverride({ kind: 'css', css: 'wait' }); }
    });
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('wait');
    sink.setOverride(null);
    expect(el.style.cursor).toBe('help');
  });

  it('follows an element changed during a probe, and gives the old one back what it showed', () => {
    let once = true;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const b = { style: { cursor: '' } };
    const a = observed('help', (v) => {
      if (v === 'grab' && once) { once = false; el = b; sink!.setOverride(grab); }
    });
    let el: { style: { cursor: string } } = a;
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride(grab);
    expect(a.style.cursor).toBe('help');
    expect(b.style.cursor).toBe('grab');
    sink.setOverride(null);
    expect(b.style.cursor).toBe('');
  });

  it('lets a clear made by the shown write itself put back what the element showed', () => {
    let armed = false;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('help', (v) => {
      if (v === 'grab' && armed) { armed = false; sink!.setOverride(null); }
    });
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride(grab);
    sink.setOverride(null);
    armed = true;
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('help');
  });

  /** An element that takes `valid` alone and runs `onSet` after an assignment: each one, or each that changes it. */
  function strict(initial: string, valid: readonly string[], tellAll: boolean, onSet: (value: string) => void) {
    let value = initial;
    return { style: { get cursor() { return value; }, set cursor(v: string) {
      const before = value;
      if (v === '' || valid.includes(v)) value = v;
      if (tellAll || value !== before) onSet(value);
    } } };
  }

  it.each([
    ['taken', 'grab', 'changes', false], ['taken', 'grab', 'assignments', true],
    ['refused', 'grabing', 'changes', false], ['refused', 'grabing', 'assignments', true],
  ])('settles when an observer reasserts a %s override, %s, told of %s', (verdict, value, _, tellAll) => {
    let asserting = false;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = strict('help', ['help', 'crosshair', 'grab'], tellAll, () => { if (asserting) sink!.setOverride(css(value)); });
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase(css('crosshair'));
    asserting = true;
    sink.setOverride(css(value));
    expect(el.style.cursor).toBe(verdict === 'taken' ? 'grab' : 'crosshair');
    asserting = false;
    sink.setOverride(null);
    expect(el.style.cursor).toBe('crosshair');
    sink.release!();
    expect(el.style.cursor).toBe('help');
  });

  it.each(['clear', 'release'] as const)("leaves a cursor an observer put over the sink's on %s", (operation) => {
    let replacing = false;
    const el = observed('help', (v) => {
      if (v === 'grab' && replacing) { replacing = false; el.style.cursor = 'wait'; }
    });
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    const show = () => (operation === 'release' ? sink.setBase(grab) : sink.setOverride(grab));
    const giveBack = () => (operation === 'release' ? sink.release!() : sink.setOverride(null));
    show();
    giveBack();
    expect(el.style.cursor).toBe('help');
    replacing = true;
    show();
    expect(el.style.cursor).toBe('wait');
    giveBack();
    expect(el.style.cursor).toBe('wait');
  });
});

it('asks the style adapter even when the wrapper carries an owner document', () => {
  let cursor = 'help';
  const style = {
    get cursor() { return cursor; },
    set cursor(value: string) { if (value !== 'grab') cursor = value; },
  };
  const painted = createPaintedCursorState();
  const sink = createCursorSink({ element: () => ({ style, ownerDocument: document }), painted: () => painted });
  sink.setBase({ kind: 'painted', glyph: 'brush', angle: 0, worldRadius: 10 });
  sink.setOverride({ kind: 'css', css: 'grab' });
  expect(painted.active()).toBe(true);
  expect(cursor).toBe('none');
});

it.each([true, false])('settles a repeated override through fresh wrappers, accepted: %s', (accept) => {
  let cursor = 'help';
  const grab = { kind: 'css', css: 'grab' } as const;
  const style = {
    get cursor() { return cursor; },
    set cursor(value: string) {
      if (value !== 'grab' || accept) cursor = value;
      sink.setOverride(grab);
    },
  };
  const sink = createCursorSink({ element: () => ({ style }), painted: () => undefined });
  sink.setOverride(grab);
  expect(cursor).toBe(accept ? 'grab' : 'help');
});

it('keeps the host cursor when the host cancels during the probe clear', () => {
  let cursor = 'help';
  const style = {
    get cursor() { return cursor; },
    set cursor(value: string) {
      cursor = value;
      if (value === '') {
        cursor = 'wait';
        sink.setOverride(null);
      }
    },
  };
  const sink = createCursorSink({ element: () => ({ style }), painted: () => undefined });
  sink.setOverride({ kind: 'css', css: 'grab' });
  expect(cursor).toBe('wait');
});

it.each([false, true])('settles a canceled assignment that stores after notifying, cached: %s', (cached) => {
  let cursor = 'help';
  let armed = false;
  const style = {
    get cursor() { return cursor; },
    set cursor(value: string) {
      if (value === 'grab' && armed) {
        armed = false;
        sink.setOverride(null);
      }
      cursor = value;
    },
  };
  const sink = createCursorSink({ element: () => ({ style }), painted: () => undefined });
  const grab = { kind: 'css', css: 'grab' } as const;
  if (cached) {
    sink.setOverride(grab);
    sink.setOverride(null);
  }
  armed = true;
  sink.setOverride(grab);
  expect(cursor).toBe('help');
});
