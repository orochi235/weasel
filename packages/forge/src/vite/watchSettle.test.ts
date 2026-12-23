// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Plugin } from 'vite';
import { forge } from './plugin';
import { settledWatch, watchBackend, WRITE_SETTLE } from './watchSettle';

const configOf = (watch?: Record<string, unknown> | null) => {
  const own = forge({ stories: ['*.stories.tsx'] }).find((p) => p.name === 'weaselforge') as Plugin;
  const hook = own.config as (config: object, env: { command: 'serve' | 'build'; mode: string }) => { server?: { watch?: unknown } };
  return hook({ root: '/repo', ...(watch === undefined ? {} : { server: { watch } }) }, { command: 'serve', mode: 'development' });
};

const MAC = { platform: 'darwin', env: {}, fseventsLoads: true } as const;
const LINUX = { platform: 'linux', env: {}, fseventsLoads: false } as const;

describe('settledWatch', () => {
  it('waits for a write to settle off macOS, and not on it', () => {
    expect(settledWatch(undefined, LINUX)).toEqual({ awaitWriteFinish: WRITE_SETTLE });
    expect(settledWatch(undefined, MAC)).toBeUndefined();
  });

  it('waits for a write to settle on macOS where the server polls or turns fsevents off', () => {
    expect(settledWatch({ usePolling: true, interval: 10 }, MAC)).toEqual({ awaitWriteFinish: WRITE_SETTLE });
    expect(settledWatch({ useFsEvents: false }, MAC)).toEqual({ awaitWriteFinish: WRITE_SETTLE });
    expect(settledWatch({ usePolling: true, useFsEvents: true }, MAC)).toBeUndefined();
  });

  it('waits for a write to settle on a mac where fsevents does not load, since chokidar polls there', () => {
    expect(settledWatch(undefined, { ...MAC, fseventsLoads: false })).toEqual({ awaitWriteFinish: WRITE_SETTLE });
  });

  it('leaves a config that says how to wait, or that watches nothing, as it is', () => {
    expect(settledWatch({ awaitWriteFinish: false }, LINUX)).toBeUndefined();
    expect(settledWatch(null, LINUX)).toBeUndefined();
  });
});

describe('watchBackend', () => {
  it('polls where the environment says, unless fsevents is in use', () => {
    expect(watchBackend(undefined, { ...LINUX, env: { CHOKIDAR_USEPOLLING: '1' } })).toBe('polling');
    expect(watchBackend({ usePolling: true }, { ...LINUX, env: { CHOKIDAR_USEPOLLING: 'false' } })).toBe('native');
    expect(watchBackend(undefined, { ...MAC, env: { CHOKIDAR_USEPOLLING: '1' } })).toBe('fsevents');
  });

  it('polls on a mac where fsevents does not load', () => {
    expect(watchBackend(undefined, { ...MAC, fseventsLoads: false })).toBe('polling');
    expect(watchBackend({ usePolling: false }, { ...MAC, fseventsLoads: false })).toBe('native');
  });
});

describe('the forge plugin', () => {
  it("waits for writes to settle off macOS, as the repo's own dev servers do", () => {
    const platform = Object.getOwnPropertyDescriptor(process, 'platform')!;
    Object.defineProperty(process, 'platform', { ...platform, value: 'linux' });
    try {
      expect(configOf().server?.watch).toEqual({ awaitWriteFinish: WRITE_SETTLE });
      expect(configOf({ awaitWriteFinish: false }).server?.watch).toBeUndefined();
    } finally {
      Object.defineProperty(process, 'platform', platform);
    }
  });
});
