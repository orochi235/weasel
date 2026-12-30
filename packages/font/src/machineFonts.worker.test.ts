// @vitest-environment node
// A worker has an OffscreenCanvas and no document, which jsdom cannot take away.
import { afterEach, expect, it, vi } from 'vitest';
import { installedFamiliesIn } from './machineFonts';

afterEach(() => vi.unstubAllGlobals());

it('finds installed families through an offscreen context in a worker', () => {
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() {
      return {
        font: '',
        clearRect(): void {},
        fillText(): void {},
        getImageData: () => ({ data: new Uint8ClampedArray(4) }),
        measureText(): { width: number } { return { width: this.font.includes('"Arial"') ? 777 : 500 }; },
      };
    }
  });
  expect(typeof document).toBe('undefined');
  expect(installedFamiliesIn(['Papyrus', 'Arial'])).toEqual(['Arial']);
});
