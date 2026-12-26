/**
 * Whether a `GPUDevice` has been lost, heard through one reaction per device. A reaction on
 * `device.lost` holds what it closes over until the device goes, and the page's one device
 * outlives every renderer built on it, so a renderer must not register its own: it subscribes
 * with {@link onDeviceLost}, and its unsubscribe lets the renderer go.
 */
import { createEmitter, createPart } from '@weasel-js/registry';

const WATCHED = new WeakSet<GPUDevice>();
const LOST = new WeakSet<GPUDevice>();
const lossOf = createPart((_device: GPUDevice) => createEmitter());

/** Start hearing `device` go, once per device, and log the loss unless it was destroyed on purpose. */
export function watchDeviceLoss(device: GPUDevice): void {
  if (WATCHED.has(device)) return;
  WATCHED.add(device);
  void device.lost.then((info) => {
    LOST.add(device);
    if (info.reason !== 'destroyed') console.error(`weasel: the WebGPU device was lost: ${info.message}`);
    lossOf(device).emit();
  });
}

/** Whether `device`, watched with {@link watchDeviceLoss}, has been lost. */
export function deviceIsLost(device: GPUDevice): boolean {
  return LOST.has(device);
}

/** Call `listener` when `device`, watched with {@link watchDeviceLoss}, is lost. A device lost already is not
 *  announced again. Returns the unsubscribe. */
export function onDeviceLost(device: GPUDevice, listener: () => void): () => void {
  return lossOf(device).subscribe(listener);
}
