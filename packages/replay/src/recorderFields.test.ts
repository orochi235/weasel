import { afterEach, describe, expect, it } from 'vitest';
import { createInputRecorder } from './recorder';

describe('keys typed in a text field', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('records a chord a binding took in a text field, and leaves out one the field kept and plain typing', () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const field = document.body.appendChild(document.createElement('input'));
    // Stands in for the dispatcher, which prevents a keystroke an `inFields` binding takes.
    const takeF2 = (e: KeyboardEvent): void => { if (e.key === 'F2') e.preventDefault(); };
    window.addEventListener('keydown', takeF2);
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    const type = (key: string, init: KeyboardEventInit = {}): void => {
      field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key, ...init }));
      field.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, cancelable: true, key, ...init }));
    };
    type('F2', { code: 'F2' });
    type('a', { code: 'KeyA', ctrlKey: true });
    type('d', { code: 'KeyD' });
    const out = rec.stop();
    window.removeEventListener('keydown', takeF2);
    expect(out.events.map((e) => `${e.type}:${e.key}`)).toEqual(['keydown:F2', 'keyup:F2']);
  });

  it('decides a chord still undecided when the recording stops', () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const field = document.body.appendChild(document.createElement('input'));
    const rec = createInputRecorder({ canvas: () => canvas });
    rec.start();
    field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'F3', code: 'F3' }));
    expect(rec.stop().events).toEqual([]);
  });

  it('keeps the release for an accepted press when a field owns a repeat', () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const field = document.body.appendChild(document.createElement('input'));
    const recorder = createInputRecorder({ canvas: () => canvas });
    const init = { bubbles: true, cancelable: true, key: 'F2', code: 'F2' };
    recorder.start();
    canvas.dispatchEvent(new KeyboardEvent('keydown', init));
    field.dispatchEvent(new KeyboardEvent('keydown', { ...init, repeat: true }));
    field.dispatchEvent(new KeyboardEvent('keyup', init));
    expect(recorder.stop().events.map((event) => event.type)).toEqual(['keydown', 'keyup']);
  });

  it('drops a field chord when a subscriber stops on its provisional count', () => {
    const field = document.body.appendChild(document.createElement('input'));
    const recorder = createInputRecorder({ canvas: () => null });
    let recording: ReturnType<typeof recorder.stop> | undefined;
    recorder.subscribe(() => {
      if (recorder.eventCount() === 1) recording = recorder.stop();
    });
    recorder.start();
    field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'F2' }));
    expect(recording?.events).toEqual([]);
    expect(recorder.eventCount()).toBe(0);
  });
});
