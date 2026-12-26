/**
 * The GPU devices the parity harness draws on: the one its cases share, and what each device raised outside any
 * error scope.
 */
import { forgetRendererDevice, requestRendererDevice } from '../gpu/webgpu/requestRendererDevice';

/** A device's share of the harness, which owns the listening to it: from the record's making until the device is lost
 *  or released, or the record is dropped. */
export interface DeviceRecord {
  /** What the device raised outside any scope, and its loss. A scope's own error rejects that scope. */
  readonly errors: string[];
  /** Settles once the last frame queued on the device has, either way: the next frame waits for it, since WebGPU
   *  gives an uncaptured error no frame to belong to. */
  tail: Promise<void>;
  /** How many frames are queued on the device or drawing. */
  frames: number;
  /** Aborted once the device is no longer heard. */
  readonly listening: AbortController;
}

/** Every device's record, made on first use: a test may hand a frame a device `parityDevice` never opened. */
const records = new Map<GPUDevice, DeviceRecord>();
/** The devices lost or released, which no later record hears. */
const retired = new WeakSet<GPUDevice>();

export function recordOf(gpu: GPUDevice): DeviceRecord {
  let record = records.get(gpu);
  if (!record) {
    record = { errors: [], tail: Promise.resolve(), frames: 0, listening: new AbortController() };
    records.set(gpu, record);
    if (retired.has(gpu)) record.listening.abort();
    else listen(gpu, record);
  }
  return record;
}

function listen(gpu: GPUDevice, record: DeviceRecord): void {
  const { errors, listening: { signal } } = record;
  gpu.addEventListener('uncapturederror', (e) => {
    const { message } = (e as GPUUncapturedErrorEvent).error;
    // The browser's own copy into the canvas, which headless Chromium without
    // the GPU attempts into a texture it cannot make.
    if (!message.includes('CopyTextureForBrowser')) errors.push(`uncaptured: ${message}`);
  }, { signal });
  void gpu.lost.then((info) => {
    // A device released before its loss arrived is no case's to report.
    if (signal.aborted) return;
    if (info.reason !== 'destroyed') errors.push(`device lost: ${info.message}`);
    retired.add(gpu);
    record.listening.abort();
    forgetSpent(gpu, record);
  });
}

/** Drop `record` where its device is no longer heard, its errors are taken, and no frame is queued on it. */
export function forgetSpent(gpu: GPUDevice, record: DeviceRecord): void {
  if (record.listening.signal.aborted && record.errors.length === 0 && record.frames === 0 && records.get(gpu) === record) {
    records.delete(gpu);
  }
}

function dropRecord(gpu: GPUDevice): void {
  records.get(gpu)?.listening.abort();
  records.delete(gpu);
}

/** Every device with a record. */
export const recordedDevices = (): GPUDevice[] => [...records.keys()];

/** The WebGPU errors no scope caught on `gpu` since they were last taken. */
export function takeErrorsOf(gpu: GPUDevice): string[] {
  const record = records.get(gpu);
  if (!record) return [];
  const errors = record.errors.splice(0);
  forgetSpent(gpu, record);
  return errors;
}

/** The WebGPU errors no scope caught since the last call, from every device. */
export function takeErrors(): string[] {
  return recordedDevices().flatMap(takeErrorsOf);
}

/** Settles once every frame queued on any device now has. */
export async function framesSettled(): Promise<void> {
  await Promise.all([...records.values()].filter((record) => record.frames > 0).map((record) => record.tail));
}

/** Drop the errors nothing took, and the record of every device no frame is queued on but the shared one, which
 *  stays heard between cases. */
export function forgetIdleRecords(): void {
  for (const [gpu, record] of records) {
    record.errors.length = 0;
    if (record.frames === 0 && gpu !== shared?.gpu) dropRecord(gpu);
  }
}

interface SharedDevice {
  readonly request: Promise<GPUDevice | null>;
  readonly opening: Promise<GPUDevice>;
  /** The device once open. */
  gpu?: GPUDevice;
}

let shared: SharedDevice | null = null;
let latest: GPUDevice | null = null;

/** The shared device last opened, still the latest once lost, until another opens or it is released. */
export const latestDevice = (): GPUDevice | null => latest;

/** The shared device, every uncaptured error it raises collected for `takeErrors`,
 *  and requested again once it is lost. */
export function parityDevice(): Promise<GPUDevice> {
  if (shared) return shared.opening;
  const request = requestRendererDevice();
  // Forgets this open only: a later one may be the shared device by then.
  const forget = (): void => { if (shared === own) shared = null; };
  const opening = request.then((gpu) => {
    if (!gpu) throw new Error('no WebGPU device: the browser project launches Chromium with --enable-unsafe-webgpu');
    // One released while it opened is no case's to hear.
    if (shared === own) {
      own.gpu = latest = gpu;
      recordOf(gpu);
      void gpu.lost.then(forget);
    }
    return gpu;
  }).catch((err: unknown) => {
    forget();
    throw err;
  });
  const own: SharedDevice = { request, opening };
  shared = own;
  return opening;
}

/** Destroy the shared device and forget it, with what it raised. */
export function destroySharedDevice(): void {
  const held = shared;
  shared = latest = null;
  if (!held) return;
  forgetRendererDevice(held.request);
  const end = (gpu: GPUDevice): void => {
    retired.add(gpu);
    dropRecord(gpu);
    gpu.destroy();
  };
  if (held.gpu) end(held.gpu);
  else void held.opening.then(end, () => {});
}
