import { afterEach, expect, it, vi } from 'vitest';
import { settleFrames } from './frameClock';

afterEach(() => { vi.unstubAllGlobals(); });

/** The module loaded over a clock run by hand, as the native one, then a stub of the request alone over that. */
async function loadUnderStub() {
  const nativeCancel = vi.fn();
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', nativeCancel);
  vi.resetModules();
  const { settleFrames: settle } = await import('./frameClock');
  const stubbed: FrameRequestCallback[] = [];
  /** Stubs the request with handles from 1 and wraps the stub, as `actSettled` does. */
  const stub = () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => stubbed.push(cb));
    settle().release();
  };
  return { nativeCancel, stub, stubbed };
}

it('cancels a stub\'s frame, pending or run, without canceling the native frame of the same handle', async () => {
  const { nativeCancel, stub, stubbed } = await loadUnderStub();
  requestAnimationFrame(() => {});
  stub();
  const ran = vi.fn();
  const id = requestAnimationFrame(ran);
  expect(id).toBe(1);
  cancelAnimationFrame(id);
  stubbed[0]!(0);
  expect(ran).not.toHaveBeenCalled();
  cancelAnimationFrame(id);
  expect(nativeCancel).not.toHaveBeenCalled();
});

it('still cancels a native frame asked for before a stub of the request alone', async () => {
  const { nativeCancel, stub } = await loadUnderStub();
  const id = requestAnimationFrame(() => {});
  stub();
  cancelAnimationFrame(id);
  expect(nativeCancel).toHaveBeenCalledExactlyOnceWith(id);
});

it('leaves a later settle holding when an earlier one is held or released again', () => {
  const due: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => due.push(cb));
  const first = settleFrames();
  first.release();
  first.hold();
  const second = settleFrames();
  const ran = vi.fn();
  requestAnimationFrame(ran);
  due[0]!(0);
  expect(ran).toHaveBeenCalledOnce();
  second.hold();
  requestAnimationFrame(ran);
  due[1]!(0);
  first.release();
  expect(ran).toHaveBeenCalledOnce();
  second.release();
  expect(ran).toHaveBeenCalledTimes(2);
});
