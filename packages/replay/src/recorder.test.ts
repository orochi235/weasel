import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { createInputRecorder } from './recorder';

// jsdom-friendly: PointerEvent, KeyboardEvent, WheelEvent all exist on the
// jsdom window. We never need a real GPU canvas — a stand-in HTMLCanvasElement
// is enough for the recorder's target classification.

function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  document.body.appendChild(c);
  return c;
}

describe('createInputRecorder', () => {
  let canvas: HTMLCanvasElement;

  beforeEach(() => {
    canvas = makeCanvas();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('collects dispatched pointer + keyboard events while active', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    expect(rec.isRecording()).toBe(true);

    canvas.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, clientX: 10, clientY: 20, pointerType: 'mouse', pointerId: 1, isPrimary: true,
    }));
    canvas.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, clientX: 12, clientY: 24, pointerId: 1,
    }));
    canvas.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true, clientX: 15, clientY: 30, pointerId: 1,
    }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }));
    document.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' }));

    const out = rec.stop();
    expect(rec.isRecording()).toBe(false);

    const types = out.events.map((e) => e.type);
    expect(types).toEqual(['pointerdown', 'pointermove', 'pointerup', 'keydown', 'keyup']);
    expect(out.events[0].clientX).toBe(10);
    expect(out.events[0].clientY).toBe(20);
    expect(out.events[3].key).toBe('a');
    expect(out.version).toBe(1);
    expect(out.scene).toBeNull();
  });

  it("records a key's physical code, and repeat only on an auto-repeat", () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'º', code: 'Digit0' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'º', code: 'Digit0', repeat: true }));
    const [first, second] = rec.stop().events;
    expect(first).toMatchObject({ key: 'º', code: 'Digit0' });
    expect(first.repeat).toBeUndefined();
    expect(second).toMatchObject({ code: 'Digit0', repeat: true });
  });

  it("captures a scene snapshot at start() via snapshotScene", () => {
    let calls = 0;
    const fakeSnap = {
      version: 2 as const,
      scene: { version: 1, nodes: [] },
      view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
    };
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ snapshotScene: () => { calls++; return fakeSnap; } });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    const out = rec.stop();
    expect(calls).toBe(1);
    expect(out.scene).toEqual(fakeSnap);
  });

  it('classifies target as canvas / document / other', () => {
    const other = document.createElement('div');
    document.body.appendChild(other);

    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'x' }));
    other.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
    const out = rec.stop();

    const byType = Object.fromEntries(out.events.map((e) => [e.type, e.target]));
    expect(byType['pointerdown']).toBe('canvas');
    expect(byType['keydown']).toBe('document');
    expect(byType['pointermove']).toBe('document');
  });

  it('leaves out keys typed into an editable field, which replay would send to the canvas', () => {
    const field = document.createElement('input');
    document.body.appendChild(field);
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'd' }));
    field.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'd' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'x' }));
    const out = rec.stop();
    field.remove();
    expect(out.events.map((e) => e.key)).toEqual(['x']);
  });

  it('stamps each event with the clock time since start', () => {
    let t = 1000;
    const rec = createInputRecorder({ canvas: () => canvas, clock: () => t });
    rec.start();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    t += 7;
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
    t += 12;
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(rec.stop().events.map((e) => e.t)).toEqual([0, 7, 19]);
  });

  it('default gesture-only profile keeps pointer entry without idle pointermove', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    // The pointer was already over the canvas when recording began.
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 1, clientY: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10, pointerId: 1 }));
    // Inside gesture — captured.
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 12, clientY: 12, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 14, clientY: 14, pointerId: 1 }));
    // After pointerup — dropped again.
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 20, clientY: 20 }));
    const out = rec.stop();
    expect(out.events.map((e) => e.type)).toEqual(['pointerenter', 'pointerdown', 'pointermove', 'pointerup']);
    expect(out.profile).toBe('gesture-only');
  });

  it('keeps only the moves of a pointer that is itself held, not every move while some pointer is', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ throttleMs: 0 });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'touch' }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: 5 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 6 }));
    const moves = rec.stop().events.filter((e) => e.type === 'pointermove');
    expect(moves.map((e) => e.clientX)).toEqual([6]);
  });

  it("profile='full' captures every pointermove regardless of gesture state", () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'full', throttleMs: 0 });
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 1, clientY: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 2, clientY: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 3, clientY: 3 }));
    const out = rec.stop();
    expect(out.profile).toBe('full');
    expect(out.events.map((e) => e.type)).toEqual([
      'pointermove', 'pointerdown', 'pointermove', 'pointerup', 'pointermove',
    ]);
  });

  it("profile='events-only' drops intermediate moves before a recorded release", () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'events-only' });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 5, clientY: 5 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 6, clientY: 6 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'z' }));
    const out = rec.stop();
    expect(out.profile).toBe('events-only');
    expect(out.events.map((e) => e.type)).toEqual(['pointerdown', 'pointerup', 'keydown']);
  });

  it('pointercancel ends a gesture for the purpose of pointermove gating', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 }));
    canvas.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 7 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 99, clientY: 99 }));
    const out = rec.stop();
    expect(out.events.map((e) => e.type)).toEqual(['pointerdown', 'pointercancel', 'pointerenter']);
  });

  it('pointermove records omit button/buttons/pointerType/pointerId and the modifier bitmask for a mouse hover with no modifiers held', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'full' });
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 5, clientY: 6, pointerId: 1, pointerType: 'mouse' }));
    const out = rec.stop();
    const e = out.events[0];
    expect(e.type).toBe('pointermove');
    expect(e.clientX).toBe(5);
    expect(e.clientY).toBe(6);
    // Stripped fields:
    expect(Object.prototype.hasOwnProperty.call(e, 'button')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(e, 'buttons')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(e, 'pointerType')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(e, 'pointerId')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(e, 'm')).toBe(false);
  });

  it('names the pointer of a move that is not the latest one pressed', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ throttleMs: 0 });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1 }));
    const moves = rec.stop().events.filter((e) => e.type === 'pointermove');
    expect(moves.map((e) => e.pointerId)).toEqual([1, undefined, undefined]);
  });

  it('throttles each pointer of a gesture on its own', () => {
    let t = 1000;
    const rec = createInputRecorder({ canvas: () => canvas, clock: () => t });
    rec.start();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1 }));
    t += 1;
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2 }));
    const moves = rec.stop().events.filter((e) => e.type === 'pointermove');
    expect(moves).toHaveLength(2);
  });

  it('throttles pointermove at the default ~60Hz rate', () => {
    let t = 1000;
    const rec = createInputRecorder({ canvas: () => canvas, clock: () => t });
    rec.start({ profile: 'full' });  // 'full' so idle moves aren't dropped for a different reason
    // First move always lands (post-pointerdown bypass and otherwise).
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 1, clientY: 1 }));
    // A burst spread across 15ms — inside the 16ms window, so none land.
    for (let i = 0; i < 10; i++) {
      t += 1.5;
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 2 + i, clientY: 2 }));
    }
    // Past the throttle window; the next move lands again.
    t += 10;
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 99, clientY: 99 }));
    const out = rec.stop();
    const moves = out.events.filter((e) => e.type === 'pointermove');
    expect(moves.length).toBe(2);
    expect(moves[0].clientX).toBe(1);
    expect(moves[1].clientX).toBe(99);
  });

  it('throttleMs: 0 disables throttling', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'full', throttleMs: 0 });
    for (let i = 0; i < 10; i++) {
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: i, clientY: 0 }));
    }
    const out = rec.stop();
    expect(out.events.filter((e) => e.type === 'pointermove')).toHaveLength(10);
  });

  it('throttle resets per gesture (first move of every new down lands)', async () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();  // default gesture-only + throttle 16
    // Gesture 1
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 10, clientY: 10, pointerId: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    // Gesture 2 — immediately following, no real-time gap. The first
    // pointermove must still land because pointerdown resets its pointer's throttle.
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 20, clientY: 20, pointerId: 2 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2 }));
    const out = rec.stop();
    const moves = out.events.filter((e) => e.type === 'pointermove');
    expect(moves.map((m) => m.clientX)).toEqual([10, 20]);
  });

  it('encodes held modifiers into the m bitmask', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'full', throttleMs: 0 });
    canvas.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, clientX: 0, clientY: 0, shiftKey: true,
    }));
    canvas.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, clientX: 1, clientY: 1, altKey: true, metaKey: true,
    }));
    const out = rec.stop();
    // MOD_SHIFT === 8
    expect(out.events[0].m).toBe(8);
    // MOD_ALT | MOD_META === 1 | 4 === 5
    expect(out.events[1].m).toBe(5);
    // Boolean fields are no longer emitted (bitmask supersedes them).
    expect(Object.prototype.hasOwnProperty.call(out.events[0], 'shiftKey')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(out.events[1], 'altKey')).toBe(false);
  });

  it('decodeModifiers reads bitmask or legacy boolean fields', async () => {
    const { decodeModifiers, MOD_ALT, MOD_ALTGRAPH, MOD_SHIFT } = await import('./recorder');
    expect(decodeModifiers({ m: MOD_ALT | MOD_SHIFT }))
      .toEqual({ altKey: true, ctrlKey: false, metaKey: false, shiftKey: true, modifierAltGraph: false });
    expect(decodeModifiers({ m: MOD_ALTGRAPH }))
      .toEqual({ altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, modifierAltGraph: true });
    // Legacy recording with boolean fields only — backward compat.
    expect(decodeModifiers({ ctrlKey: true, shiftKey: true }))
      .toEqual({ altKey: false, ctrlKey: true, metaKey: false, shiftKey: true, modifierAltGraph: false });
    // Neither — all false.
    expect(decodeModifiers({}))
      .toEqual({ altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, modifierAltGraph: false });
  });

  it('attaches no listeners outside of start()/stop()', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    // Dispatch before start — must not be captured.
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    rec.start();
    rec.stop();
    // Dispatch after stop — also must not be captured.
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    // A fresh start records a clean slate.
    rec.start();
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    const out = rec.stop();
    expect(out.events.map((e) => e.type)).toEqual(['pointerup']);
  });

  it('hears pointer and wheel input on its surface only, and keys anywhere', () => {
    const sidebar = document.createElement('button');
    document.body.appendChild(sidebar);
    const rec = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
    rec.start();
    sidebar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    sidebar.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 3 }));
    sidebar.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }));
    expect(rec.stop().events.map((e) => e.type)).toEqual(['pointerdown', 'wheel', 'keydown']);

    // And stop() takes the surface's listeners off again.
    rec.start();
    rec.stop();
    rec.start();
    canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(rec.stop().events).toHaveLength(1);
  });

  it('leaves out a key the host says is its own', () => {
    const rec = createInputRecorder({ canvas: () => canvas, skipKey: (e) => e.key === 'F9' });
    rec.start();
    document.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'F9' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9' }));
    expect(rec.stop().events.map((e) => e.key)).toEqual(['a']);
  });
  it("records a wheel's deltaMode when it counts lines or pages", () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 3, deltaMode: 1 }));
    canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaY: 40 }));
    const [lines, pixels] = rec.stop().events;
    expect(lines).toMatchObject({ deltaY: 3, deltaMode: 1 });
    expect('deltaMode' in pixels).toBe(false);
  });
  it('starts the clock once the baseline is taken, so a slow snapshot shifts no event', () => {
    let t = 1000;
    const rec = createInputRecorder({ canvas: () => canvas, clock: () => t });
    rec.start({ snapshotScene: () => { t += 300; return { version: 2, scene: {}, view: null }; } });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(rec.stop().events[0].t).toBe(0);
  });
  it("returns an empty recording from an idle stop, with none of the last one's baseline", () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'full', snapshotScene: () => ({ version: 2, scene: { nodes: [1] }, view: null }) });
    expect(rec.stop().scene).not.toBeNull();
    const idle = rec.stop();
    expect(idle).toMatchObject({ scene: null, events: [] });
    expect('profile' in idle).toBe(false);
  });
  it('records the release of a recorded press even when a field has taken focus since', () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'h', code: 'KeyH' }));
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    field.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'h', code: 'KeyH' }));
    field.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'j', code: 'KeyJ' }));
    expect(rec.stop().events.map((e) => `${e.type}:${e.key}`)).toEqual(['keydown:h', 'keyup:h']);
  });

  it('records an Escape that a drag stops in window capture, as the drag sees it', () => {
    const rec = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
    rec.start();
    const stop = (e: KeyboardEvent) => { if (e.key === 'Escape') e.stopPropagation(); };
    window.addEventListener('keydown', stop, true);
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    } finally {
      window.removeEventListener('keydown', stop, true);
    }
    expect(rec.stop().events.map((e) => e.key)).toEqual(['Escape']);
  });

  it("hears keys in the document of a canvas inside a frame, and replays them there", async () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const inner = frame.contentDocument!;
    const win = frame.contentWindow as unknown as typeof globalThis;
    const framed = inner.body.appendChild(inner.createElement('canvas'));
    const rec = createInputRecorder({ canvas: () => framed, surface: () => framed });
    rec.start();
    inner.dispatchEvent(new win.KeyboardEvent('keydown', { bubbles: true, key: 'k' }));
    const out = rec.stop();
    expect(out.events).toMatchObject([{ type: 'keydown', key: 'k', target: 'document' }]);

    const { replayRecording } = await import('./replay');
    const heard: string[] = [];
    inner.addEventListener('keydown', (e) => heard.push(e.key));
    await replayRecording(out, { canvas: framed, mode: 'flush' });
    expect(heard).toEqual(['k']);
  });

  it('cancels each held press when the window loses focus, as a live drag cancels', () => {
    const rec = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
    rec.start({ throttleMs: 0 });
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse', buttons: 1 }));
    const field = document.body.appendChild(document.createElement('input'));
    field.dispatchEvent(new FocusEvent('blur'));
    window.dispatchEvent(new FocusEvent('blur'));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', buttons: 1 }));
    const out = rec.stop();
    expect(out.events.map((e) => e.type)).toEqual(['pointerdown', 'pointercancel', 'pointerenter']);
    expect(out.events[1]).toMatchObject({ pointerId: 1, pointerType: 'mouse', buttons: 0, target: 'canvas' });
  });

  it('records the release of a held press outside a surface that did not capture it, once', () => {
    const surface = document.body.appendChild(document.createElement('div'));
    const outside = document.body.appendChild(document.createElement('div'));
    const rec = createInputRecorder({ canvas: () => surface, surface: () => surface });
    rec.start({ profile: 'full', throttleMs: 0 });
    const ptr = { bubbles: true, pointerId: 1, pointerType: 'mouse' };
    surface.dispatchEvent(new PointerEvent('pointerdown', { ...ptr, buttons: 1 }));
    outside.dispatchEvent(new PointerEvent('pointerup', ptr));
    surface.dispatchEvent(new PointerEvent('pointermove', ptr));
    surface.dispatchEvent(new PointerEvent('pointerdown', { ...ptr, buttons: 1 }));
    surface.dispatchEvent(new PointerEvent('pointerup', ptr));
    outside.dispatchEvent(new PointerEvent('pointerup', { ...ptr, pointerId: 9 }));
    const out = rec.stop();
    expect(out.events.map((e) => e.type)).toEqual(['pointerdown', 'pointerup', 'pointermove', 'pointerdown', 'pointerup']);
    expect(out.events[1].target).toBe('document');
    expect(out.events[2].buttons).toBeUndefined();
  });

  it('leaves out keys a focused control or an open menu owns, which the canvas never heard', () => {
    const button = document.createElement('button');
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    const item = document.createElement('div');
    menu.appendChild(item);
    document.body.append(button, menu);
    const rec = createInputRecorder({ canvas: () => canvas, surface: () => canvas });
    rec.start();
    for (const key of ['Enter', ' ', 'v']) {
      button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key }));
      button.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key }));
    }
    item.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowDown' }));
    expect(rec.stop().events.map((e) => `${e.type}:${e.key}`)).toEqual(['keydown:v', 'keyup:v']);
  });
  it('records a button pressed or released mid-drag on the move that reports it, inside the throttle', () => {
    let t = 0;
    const rec = createInputRecorder({ canvas: () => canvas, clock: () => t });
    rec.start();
    const move = (button: number, buttons: number): void => {
      t += 1;
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, button, buttons }));
    };
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, buttons: 1 }));
    move(-1, 1);
    move(2, 3);
    move(-1, 3);
    move(2, 1);
    const moves = rec.stop().events.filter((e) => e.type === 'pointermove');
    expect(moves.map((e) => [e.button, e.buttons])).toEqual([[undefined, undefined], [2, 3], [2, 1]]);
  });
  it("names a hovering pointer's type and id, which no press supplies, and replays each as a pointer of its own", async () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ profile: 'full', throttleMs: 0 });
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 5, pointerType: 'pen', pressure: 0 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse' }));
    const out = rec.stop();
    expect(out.events[0]).toMatchObject({ pointerType: 'pen', pointerId: 5 });
    expect(out.events[1].pointerType).toBeUndefined();

    const { replayRecording } = await import('./replay');
    const heard: PointerEvent[] = [];
    canvas.addEventListener('pointermove', (e) => heard.push(e));
    await replayRecording(out, { canvas, mode: 'flush' });
    expect(heard.map((e) => e.pointerType)).toEqual(['pen', 'mouse']);
    const [pen, mouse] = heard.map((e) => e.pointerId);
    expect(pen).not.toBe(mouse);
    expect([1, 5]).not.toContain(pen);
    expect([1, 5]).not.toContain(mouse);
  });

  it("records a pen's pressure, tilt and twist on its presses and moves, and no mouse's", () => {
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start({ throttleMs: 0 });
    const pen = { bubbles: true, pointerType: 'pen', pointerId: 2, pressure: 0.75, tiltX: 30, tiltY: -10, twist: 45 };
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...pen, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { ...pen, buttons: 1, pressure: 0.25 }));
    canvas.dispatchEvent(new PointerEvent('pointerup', { ...pen, pressure: 0 }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', pressure: 0.5 }));
    const [down, move, , mouse] = rec.stop().events;
    expect(down).toMatchObject({ pressure: 0.75, tiltX: 30, tiltY: -10, twist: 45 });
    expect(move).toMatchObject({ pressure: 0.25, tiltX: 30, tiltY: -10, twist: 45 });
    expect('pressure' in mouse).toBe(false);
  });
});
