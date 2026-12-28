import { beforeAll, describe, it } from 'vitest';

// Run only by scripts/vitest-timeout-contain.test.ts, as every file here is.

describe('a describe whose beforeAll hangs', () => {
  beforeAll(() => new Promise(() => {}), 50);
  it('never starts', () => {});
});

it('comes after the describe', () => {});
