import { afterEach, describe, expect, it } from 'vitest';
import type { RecordedPointer } from './recording';
import { replayRecording } from './replay';
import { createInputRecorder, type RecordedEvent } from './recorder';

const recordingOf = (events: RecordedEvent[]) => ({
  version: 1 as const, startedAt: '', viewport: { width: 100, height: 100 }, scene: null, events,
});

describe('replayed pointers', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const touch = (type: RecordedPointer['type'], pointerId: number, extra: Partial<RecordedPointer> = {}): RecordedEvent =>
    ({ type, t: 0, clientX: 0, clientY: 0, pointerType: 'touch', pointerId, buttons: 1, target: 'canvas', ...extra });

  it('records a press that is not its pointer type\'s primary as such, and leaves the field off a primary one', () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'touch', isPrimary: true }));
    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, pointerType: 'touch', isPrimary: false }));
    const [first, second] = rec.stop().events;
    expect(first).not.toHaveProperty('isPrimary');
    expect(second).toMatchObject({ isPrimary: false });
  });

  it('keeps a second finger secondary after the first lifts, and gives each pointer type its own primary', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const seen: string[] = [];
    const ids = new Set<number>();
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
      canvas.addEventListener(type, (e) => {
        const pe = e as PointerEvent;
        ids.add(pe.pointerId);
        seen.push(`${type}:${[...ids].indexOf(pe.pointerId)}:${pe.isPrimary}`);
      });
    }
    await replayRecording(recordingOf([
      touch('pointerdown', 1),
      touch('pointerdown', 2, { isPrimary: false }),
      touch('pointerup', 1, { buttons: 0 }),
      touch('pointermove', 2),
      { type: 'pointerdown', t: 0, clientX: 0, clientY: 0, pointerId: 9, buttons: 1, target: 'canvas' },
    ]), { canvas, mode: 'realtime' });
    expect(seen).toEqual([
      'pointerdown:0:true', 'pointerdown:1:false', 'pointerup:0:true', 'pointermove:1:false', 'pointerdown:2:true',
    ]);
  });

  it('infers a press that does not say from the presses of its type held, for an older recording', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const seen: boolean[] = [];
    canvas.addEventListener('pointerdown', (e) => seen.push((e as PointerEvent).isPrimary));
    await replayRecording(recordingOf([
      touch('pointerdown', 1),
      touch('pointerdown', 2),
      { type: 'pointerdown', t: 0, clientX: 0, clientY: 0, pointerType: 'pen', pointerId: 3, buttons: 1, target: 'canvas' },
    ]), { canvas, mode: 'realtime' });
    expect(seen).toEqual([true, false, true]);
  });
});

describe('replayed keys', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('ends a key that came up with another case, in a recording without physical codes, with no second release', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const ups: string[] = [];
    document.addEventListener('keyup', (e) => ups.push(e.key));
    const key = (type: 'keydown' | 'keyup', k: string): RecordedEvent => ({ type, t: 0, key: k, target: 'document' });
    await replayRecording(recordingOf([key('keydown', 'o'), key('keydown', 'Shift'), key('keyup', 'O'), key('keyup', 'Shift')]), {
      canvas, mode: 'realtime',
    });
    expect(ups).toEqual(['O', 'Shift']);
  });

  it('records and replays a keystroke typed with AltGr as AltGr, not as a Ctrl+Alt chord alone', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    canvas.dispatchEvent(new KeyboardEvent('keydown', {
      bubbles: true, key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, modifierAltGraph: true,
    }));
    const recording = rec.stop();
    const heard: Array<[boolean, boolean, boolean]> = [];
    canvas.addEventListener('keydown', (e) => heard.push([e.getModifierState('AltGraph'), e.ctrlKey, e.altKey]));
    await replayRecording(recording, { canvas, mode: 'realtime' });
    expect(heard).toEqual([[true, true, true]]);
  });
});
