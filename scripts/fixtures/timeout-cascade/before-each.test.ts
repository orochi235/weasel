import { beforeEach, it } from 'vitest';

let calls = 0;
beforeEach(() => (++calls === 1 ? new Promise<void>(() => {}) : undefined), 50);

it('whose beforeEach hangs', () => {});

it('comes after it', () => {});
