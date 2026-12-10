/** `lazyDevtools` whose hook fails to load: logged for a canvas still attached, and no one's error for one gone. */
import { describe, expect, it, vi } from 'vitest';
import { lazyDevtools } from './mount';

vi.mock('./hook', () => {
  throw new Error('the module runner closed');
});

describe('lazyDevtools', () => {
  it('drops a failed load once the canvas it was attaching to has detached', async () => {
    const onRejection = vi.fn();
    process.on('unhandledRejection', onRejection);
    try {
      const detach = lazyDevtools.attach!({} as never, {} as never);
      (detach as () => void)();
      await new Promise((r) => setTimeout(r, 20));
      expect(onRejection).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', onRejection);
    }
  });
  it('logs a failed load for a canvas still attached, leaving no unhandled rejection', async () => {
    const onRejection = vi.fn();
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    process.on('unhandledRejection', onRejection);
    try {
      const detach = lazyDevtools.attach!({} as never, {} as never);
      await new Promise((r) => setTimeout(r, 20));
      expect(onRejection).not.toHaveBeenCalled();
      expect(logged).toHaveBeenCalledWith(expect.stringMatching(/failed to load/), expect.any(Error));
      (detach as () => void)();
    } finally {
      process.off('unhandledRejection', onRejection);
      logged.mockRestore();
    }
  });
});
