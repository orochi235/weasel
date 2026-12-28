import { it } from 'vitest';

let attempts = 0;
it('times out the first time only', { timeout: 50 }, () => (++attempts === 1 ? new Promise<void>(() => {}) : undefined));

it('comes after it', () => {});
