import { afterEach, expect, it, vi } from 'vitest';
import { createReaders } from './heldMixReaders';
import { createTrialClock } from './trialClock';

afterEach(() => vi.unstubAllGlobals());

it('lets go of the references to collected views as views are added, though no subject is read', () => {
  const kept = new Set<unknown>();
  vi.stubGlobal(
    'WeakRef',
    class {
      constructor(private readonly target: unknown) {}
      deref() {
        return kept.has(this.target) ? this.target : undefined;
      }
    },
  );
  const readers = createReaders();
  const { clock } = createTrialClock({ duration: 1000 });
  const mounted = readers.add(clock);
  kept.add(mounted);
  readers.note(mounted, 'a');
  for (let i = 0; i < 1000; i++) readers.add(clock);
  expect(readers.held).toBeLessThanOrEqual(64);
  expect([...readers.subjects()]).toEqual(['a']);
});
