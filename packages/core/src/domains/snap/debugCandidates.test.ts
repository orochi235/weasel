import { describe, expect, it } from 'vitest';
import type { SnapDebugWriter } from '@weasel-js/routing';
import { resolveSnap } from '@weasel-js/geom/nd';
import type { Point } from '@weasel-js/geom';
import type { GatheredCandidate } from './gather';
import { recordSnapCandidates } from './debugCandidates';

describe('recordSnapCandidates', () => {
  it('draws a segment\'s candidate on the segment, not past its end', () => {
    const seen: { x: number; y: number }[] = [];
    const sink: SnapDebugWriter = { enabled: () => true, end() {}, write(records) { seen.push(...records.map(({ point }) => point)); } };
    const segment = { probe: 'pointer', locus: { at: [0, 0], dirs: [[10, 0]] }, span: [[0, 1]] as [number, number][], source: 's', order: 0, tier: 'target' as const, reachPx: 8 };
    const resolve = (candidates: readonly GatheredCandidate<Point>[]) => resolveSnap({
      probes: [{ id: 'pointer', at: [15, 3], role: 'pointer' }],
      input: { at: [0, 0], dirs: [[1, 0], [0, 1]] },
      delta0: [0, 0], candidates, toScreen: (p) => p,
    });
    recordSnapCandidates(sink, [segment], resolve([]), resolve, [{ id: 'pointer', at: { x: 15, y: 3 }, role: 'pointer' }], [0, 0], null);
    expect(seen).toEqual([{ x: 10, y: 0 }]);
  });
});
