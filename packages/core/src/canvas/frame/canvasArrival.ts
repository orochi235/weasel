import type { CanvasBackend } from '../backend/canvasBackend';

export interface CanvasBinding {
  canvas: HTMLCanvasElement;
  shared: boolean;
  backend: CanvasBackend;
}

function sameBinding(a: CanvasBinding, b: CanvasBinding): boolean {
  return a.canvas === b.canvas && a.shared === b.shared && a.backend === b.backend;
}

export function canvasArrival(emit: () => void) {
  let pending: { binding: CanvasBinding; cancel: () => void } | null = null;
  const cancel = (): void => {
    const wait = pending;
    pending = null;
    wait?.cancel();
  };
  return {
    cancel,
    cancelUnless(binding: CanvasBinding): void {
      if (pending && !sameBinding(pending.binding, binding)) cancel();
    },
    wait(binding: CanvasBinding, ready?: Promise<unknown>): void {
      if (pending) return;
      const { canvas } = binding;
      const complete = (): void => {
        if (pending !== wait) return;
        cancel();
        emit();
      };
      const wait = {
        binding,
        cancel: () => canvas.removeEventListener('webglcontextrestored', complete),
      };
      pending = wait;
      if (ready) {
        let notify: (() => void) | undefined = complete;
        wait.cancel = () => { notify = undefined; };
        void ready.then(() => notify?.());
      } else {
        canvas.addEventListener('webglcontextrestored', complete);
      }
    },
  };
}
