import { vi } from 'vitest';

export const waitForFrame = () => new Promise<void>(r => requestAnimationFrame(() => r()));

/** jsdom doesn't implement getContext or pointer capture; stub minimally. Returns what puts them back, so
 *  `beforeAll(stubCanvasContext)` restores them after the file's tests. */
export function stubCanvasContext(): () => void {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  const was = (['getContext', 'setPointerCapture', 'releasePointerCapture'] as const)
    .map((key) => [key, Object.getOwnPropertyDescriptor(proto, key)] as const);
  proto.getContext = vi.fn(() => {
    return {
      canvas: { width: 0, height: 0 },
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      setTransform: vi.fn(),
      scale: vi.fn(),
      setLineDash: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      stroke: vi.fn(),
      fill: vi.fn(),
      fillText: vi.fn(),
      measureText: vi.fn(() => ({ width: 10 })),
      font: '',
      textBaseline: '',
      globalAlpha: 1,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;
  });
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  return () => {
    for (const [key, own] of was) {
      if (own) Object.defineProperty(proto, key, own);
      else delete (proto as Partial<typeof proto>)[key];
    }
  };
}
