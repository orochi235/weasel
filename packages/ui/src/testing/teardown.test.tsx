import { describe, expect, it, vi } from 'vitest';
import { installLeakProbe } from '@weasel-js/react/testing/leakProbe';
import { cycle } from './teardown';

describe('cycle', () => {
  it('takes its container out of the document when the story throws', async () => {
    const probe = installLeakProbe();
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = document.body.children.length;
    const Broken = () => {
      throw new Error('broken story');
    };
    try {
      await expect(cycle(probe, Broken)).rejects.toThrow('broken story');
    } finally {
      quiet.mockRestore();
      probe.restore();
    }
    expect(document.body.children.length).toBe(before);
  });
});
