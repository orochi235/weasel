import { describe, expect, it } from 'vitest';
import { exitCodes } from './too-loaded.mjs';

/** Children that exit when told to, or with 1 once signalled, recording each signal. */
const children = (count: number) =>
  Array.from({ length: count }, () => {
    let exit: (code: number) => void = () => {};
    const done = new Promise<number>((resolve) => (exit = resolve));
    const signals: string[] = [];
    const kill = (signal: string) => {
      signals.push(signal);
      exit(1);
    };
    return { done, exit, signals, kill };
  });

describe('processes beside one too loaded', () => {
  it('are stopped whichever of them it is', async () => {
    for (const loaded of [0, 1]) {
      const both = children(2);
      const codes = exitCodes(both, (c) => c.done);
      both[loaded]!.exit(75);
      expect(await codes).toContain(75);
      expect(both[1 - loaded]!.signals).toEqual(['SIGTERM']);
      expect(both[loaded]!.signals).toEqual([]);
    }
  });

  it('are left alone when one merely fails', async () => {
    const both = children(2);
    const codes = exitCodes(both, (c) => c.done);
    both[0]!.exit(1);
    both[1]!.exit(0);
    expect(await codes).toEqual([1, 0]);
    expect(both.flatMap((c) => c.signals)).toEqual([]);
  });
});
