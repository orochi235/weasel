import { expect, it } from 'vitest';
import { liveScope } from './eligibility';
import { routedEntries } from './routedEntries';
import type { Contribution } from './types';

it('keeps both tool and ambient reach when the same tool id is in both slots', () => {
  const tool: Contribution<never> = { id: 'draw', eligibility: { focus: true } };
  const ambient: Contribution<never> = { id: 'draw', eligibility: { always: true } };
  const sources = { tools: { draw: tool }, contributions: [], ambient: [ambient] };
  const routed = routedEntries(sources).get('draw')!;
  expect(routed.slot).toBe('ambient');
  expect(liveScope('draw', routed.entry.eligibility ?? {}, { focusedId: 'draw' })).toBe('active');
  expect(liveScope('draw', routed.entry.eligibility ?? {}, { focusedId: 'other' })).toBe('ambient');
});
