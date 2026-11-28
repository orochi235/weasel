import { describe, expect, it } from 'vitest';
import { idleIn } from './fleet-daily.mjs';

const NOW = Date.parse('2026-11-27T12:00:00Z');
const job = (over: object) => ({ kind: 'test', state: 'done', started: '2026-11-27T11:00:00Z', ...over });

describe('whether the fleet is idle', () => {
  it('is, with only services running and nothing started in three minutes', () => {
    expect(idleIn([job({ kind: 'service', state: 'running', started: '2026-11-27T11:59:00Z' }), job({})], NOW)).toBe(true);
  });

  it('is not, with a job running or one started inside the window', () => {
    expect(idleIn([job({ state: 'running' })], NOW)).toBe(false);
    expect(idleIn([job({ started: '2026-11-27T11:58:30Z' })], NOW)).toBe(false);
  });
});
