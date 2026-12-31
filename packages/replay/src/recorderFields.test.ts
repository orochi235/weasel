import { isEditableTarget, takeEvent } from '@weasel-js/gestures';
import { replayRecording } from './replay';
import { afterEach, describe, expect, it } from 'vitest';
import { createInputRecorder } from './recorder';

describe('keys typed in a text field', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('leaves keys inside a menu in a shadow root to the menu', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const shadow = host.attachShadow({ mode: 'open' });
    const menu = shadow.appendChild(document.createElement('div'));
    menu.setAttribute('role', 'menu');
    const item = menu.appendChild(document.createElement('button'));
    item.focus();

    const recorder = createInputRecorder({ canvas: () => null });
    recorder.start();
    item.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, composed: true, key: 'ArrowDown' }));
    expect(recorder.stop().events).toEqual([]);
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

  it('offers a recorded field shortcut with its original editable-target restriction', async () => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    const field = document.body.appendChild(document.createElement('input'));
    const recorder = createInputRecorder({ canvas: () => canvas });
    const routes: string[] = [];
    const route = (event: KeyboardEvent) => {
      routes.push(isEditableTarget(event.target) ? 'inFields' : 'canvas');
      takeEvent(event);
    };
    window.addEventListener('keydown', route);
    try {
      recorder.start();
      field.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F2' }));
      await replayRecording(recorder.stop(), { canvas });
    } finally {
      window.removeEventListener('keydown', route);
    }
    expect(routes).toEqual(['inFields', 'inFields']);
    expect(document.querySelectorAll('input')).toHaveLength(1);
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
