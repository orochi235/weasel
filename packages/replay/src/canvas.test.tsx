import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { SceneCanvas, createScene } from '@weasel-js/core';
import { ActionsProvider, DepRegistryProvider } from '@weasel-js/routing/react';
import type { Action, ActionDeps } from '@weasel-js/routing';
import { createRecordingContribution, REPLAY_PLAY_ID, REPLAY_RECORD_ID } from './canvas';
import { createInputRecorder } from './recorder';
import { replayRecording } from './replay';
import type { RecordingSession } from './session';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn(() => null);
});
afterEach(() => cleanup());

function fakeSession(state: { recording?: boolean; playing?: boolean; recordKey?: string } = {}) {
  const detach = vi.fn();
  const session = {
    ...(state.recordKey === undefined ? {} : { recordKey: state.recordKey }),
    recording: state.recording ?? false,
    playing: state.playing ?? false,
    toggle: vi.fn(async () => {}),
    play: vi.fn(async () => {}),
    attach: vi.fn(() => detach),
  } satisfies RecordingSession;
  return { session, detach };
}

function mount(session: RecordingSession, actions: Action[] = []) {
  const scene = createScene<{ kind: 'rect' }, 'main', { x: number; y: number; width: number; height: number }>(
    { systemLayers: [{ id: 'main' }] },
  );
  return render(
    <DepRegistryProvider>
      <ActionsProvider>
        <SceneCanvas scene={scene} layers={{}} width={64} height={64} ambient={[createRecordingContribution(session), { id: 'test.actions', eligibility: { always: true }, actions }]} />
      </ActionsProvider>
    </DepRegistryProvider>,
  );
}

const actionOf = (session: RecordingSession, id: string): Action => {
  const action = createRecordingContribution(session).actions?.find((a) => a.id === id);
  if (!action) throw new Error(`no action ${id}`);
  return action;
};
const depsOf = (session: RecordingSession): ActionDeps => ({ recording: session });

describe('recording contribution', () => {
  it('hands the session the mounted canvas, and takes it back on unmount', () => {
    const { session, detach } = fakeSession();
    const view = mount(session);
    expect(session.attach).toHaveBeenCalledOnce();
    const canvas = (session.attach.mock.calls[0] as unknown as [() => Element | null])[0];
    expect(canvas()).toBe(view.container.querySelector('canvas'));
    view.unmount();
    expect(detach).toHaveBeenCalledOnce();
  });

  it("binds Record to the session's record key", () => {
    const { session } = fakeSession({ recordKey: 'F9' });
    const canvas = mount(session).container.querySelector('canvas')!;
    act(() => {
      // Keys reach the canvas last pressed; a middle press starts no gesture.
      canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 1, bubbles: true }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { button: 1, bubbles: true }));
    });
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9' })); });
    expect(session.toggle).toHaveBeenCalledOnce();
  });

  it('records field chords only when a binding takes them', () => {
    const help = vi.fn();
    const canvas = mount(fakeSession().session, [{
      id: 'test.help',
      label: 'Help',
      defaultBinding: [{ spec: { kind: 'key', key: 'F2' }, opts: { inFields: true } }],
      invoker: { timing: 'immediate', run: () => help() },
    }]).container.querySelector('canvas')!;
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 1, bubbles: true }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { button: 1, bubbles: true }));
    });
    const field = document.body.appendChild(document.createElement('input'));
    field.addEventListener('keydown', (e) => { if (e.ctrlKey) e.preventDefault(); });
    const recorder = createInputRecorder({ canvas: () => canvas });
    recorder.start();
    const type = (key: string, init: KeyboardEventInit = {}) => {
      for (const phase of ['keydown', 'keyup']) {
        field.dispatchEvent(new KeyboardEvent(phase, { bubbles: true, cancelable: true, key, ...init }));
      }
    };
    act(() => {
      field.focus();
      type('F2', { code: 'F2' });
      type('z', { code: 'KeyZ', ctrlKey: true });
      type('d', { code: 'KeyD' });
    });
    const { events } = recorder.stop();
    field.remove();
    expect(help).toHaveBeenCalledOnce();
    expect(events.map((event) => `${event.type}:${event.key}`)).toEqual(['keydown:F2', 'keyup:F2']);
  });

  it("toggles once for a held record key, not on each of its autorepeats", () => {
    const { session } = fakeSession({ recordKey: 'F9' });
    const canvas = mount(session).container.querySelector('canvas')!;
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { button: 1, bubbles: true }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { button: 1, bubbles: true }));
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9' }));
      window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9', repeat: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'F9', repeat: true }));
    });
    expect(session.toggle).toHaveBeenCalledOnce();
  });

  it('gives Record no binding when the session has no record key', () => {
    expect(actionOf(fakeSession().session, REPLAY_RECORD_ID).defaultBinding).toBeUndefined();
  });

  it('shows Record as pressed while recording, with Play disabled', () => {
    const { session } = fakeSession({ recording: true });
    expect(actionOf(session, REPLAY_RECORD_ID).active?.(depsOf(session))).toBe(true);
    expect(actionOf(session, REPLAY_PLAY_ID).enabled?.(depsOf(session))).not.toBe(true);
  });

  it('toggles from Record and plays from Play', () => {
    const { session } = fakeSession();
    const run = (id: string) => (actionOf(session, id).invoker as { run: (deps: ActionDeps) => void }).run(depsOf(session));
    run(REPLAY_RECORD_ID);
    run(REPLAY_PLAY_ID);
    expect(session.toggle).toHaveBeenCalledOnce();
    expect(session.play).toHaveBeenCalledOnce();
  });

  it('disables Record while playing', () => {
    const { session } = fakeSession({ playing: true });
    expect(actionOf(session, REPLAY_RECORD_ID).enabled?.(depsOf(session))).not.toBe(true);
    expect(actionOf(session, REPLAY_PLAY_ID).active?.(depsOf(session))).toBe(true);
  });
});

it.each([true, false])('keeps replayed keys on their canvas with another canvas active (%s)', async (otherActive) => {
  const end = vi.fn();
  const start = vi.fn(() => ({ onEnd: end }));
  const other = vi.fn();
  const a = mount(fakeSession().session, [{
    id: 'test.hold', label: 'Hold', defaultBinding: { kind: 'keyHeld', key: ' ' },
    invoker: { timing: 'ongoing', start },
  }]).container.querySelector('canvas')!;
  const b = mount(fakeSession().session, [{
    id: 'test.other', label: 'Other', defaultBinding: { kind: 'key', key: ' ' },
    invoker: { timing: 'immediate', run: other },
  }]).container.querySelector('canvas')!;
  const button = document.body.appendChild(document.createElement('button'));
  const press = { key: ' ', code: 'Space', bubbles: true };
  try {
    await act(async () => {
      const active = otherActive ? b : a;
      active.dispatchEvent(new PointerEvent('pointerdown', { button: 1, bubbles: true }));
      active.dispatchEvent(new PointerEvent('pointerup', { button: 1, bubbles: true }));
      await replayRecording({
        version: 1, startedAt: new Date().toISOString(), viewport: { width: 64, height: 64 }, scene: null,
        events: [
          { type: 'keydown', t: 0, target: 'canvas', key: ' ', code: 'Space' },
          { type: 'keyup', t: 1, target: 'canvas', key: ' ', code: 'Space' },
        ],
      }, {
        canvas: a,
        onEvent: (_, index) => {
          if (index !== 1) return;
          expect(start).toHaveBeenCalledOnce();
          button.focus();
          button.dispatchEvent(new KeyboardEvent('keydown', press));
          button.dispatchEvent(new KeyboardEvent('keyup', press));
          expect(end).not.toHaveBeenCalled();
        },
      });
    });
    expect(end).toHaveBeenCalledOnce();
    expect(other).not.toHaveBeenCalled();
  } finally {
    button.remove();
  }
});
