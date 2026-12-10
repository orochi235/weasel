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
});
