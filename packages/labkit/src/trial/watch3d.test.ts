import { afterEach, describe, expect, it, vi } from 'vitest';
import { install3dWatch, watch3d } from './watch3d';

function trialHost(trialId: string): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute('data-trial-id', trialId);
  document.body.append(host);
  return host;
}

function announce(host: Element): void {
  const canvas = document.createElement('canvas');
  host.append(canvas);
  const hook = (globalThis as { __THREE_DEVTOOLS__?: EventTarget }).__THREE_DEVTOOLS__;
  hook?.dispatchEvent(new CustomEvent('observe', { detail: { domElement: canvas } }));
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('watch3d', () => {
  it('a second call of an unsubscribe leaves a later subscription in place', () => {
    vi.useFakeTimers();
    install3dWatch();
    const host = trialHost('t1');
    const first = vi.fn();
    const stop = watch3d(host, first);
    stop();
    const later = vi.fn();
    watch3d(host, later);
    stop();
    announce(host);
    vi.runAllTimers();
    expect(first).not.toHaveBeenCalled();
    expect(later).toHaveBeenCalledWith('a three.js renderer');
  });

  it('keeps a listener that throws, or subscribes another mid-pass, from changing who hears the rest', () => {
    vi.useFakeTimers();
    install3dWatch();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = trialHost('t2');
    const late = vi.fn();
    const after = vi.fn();
    watch3d(host, () => {
      watch3d(host, late);
      throw new Error('boom');
    });
    watch3d(host, after);
    announce(host);
    vi.runAllTimers();
    expect(after).toHaveBeenCalledOnce();
    // Not from the pass it joined during, but from what it finds already there when it subscribes.
    expect(late).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  it('reports a renderer whose canvas joins the trial after its host connected outside one', () => {
    vi.useFakeTimers();
    install3dWatch();
    const found = vi.fn();
    const trial = document.createElement('div');
    trial.setAttribute('data-trial-id', 't3');
    watch3d(trial, found);
    const outside = document.createElement('div');
    const canvas = document.createElement('canvas');
    outside.append(canvas);
    document.body.append(outside);
    const hook = (globalThis as { __THREE_DEVTOOLS__?: EventTarget }).__THREE_DEVTOOLS__;
    hook?.dispatchEvent(new CustomEvent('observe', { detail: { domElement: canvas } }));
    vi.advanceTimersByTime(20);
    document.body.append(trial);
    trial.append(outside);
    vi.runAllTimers();
    expect(found).toHaveBeenCalledWith('a three.js renderer');
  });

  it('reports a renderer only to the trial it draws in, where two labs hold trials with one id', () => {
    vi.useFakeTimers();
    install3dWatch();
    const drawn = vi.fn();
    const other = vi.fn();
    const host = trialHost('twin');
    watch3d(host, drawn);
    watch3d(trialHost('twin'), other);
    announce(host);
    vi.runAllTimers();
    expect(drawn).toHaveBeenCalledOnce();
    expect(other).not.toHaveBeenCalled();
  });
});
