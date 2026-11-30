import { describe, expect, it } from 'vitest';
import { failedFilesInCiLog } from './ci-misses.mjs';

const line = (step: string, text: string) => `test\t${step}\t2026-11-30T16:34:57.7004859Z ${text}`;

describe("CI's failed log", () => {
  it('names each failing test file once, escaped colors and all', () => {
    const log = [
      line('Run npx vitest run --project=core --project=site', '^[[41m^[[1m FAIL ^[[22m^[[49m ^[[30m^[[42m core ^[[49m^[[39m packages/core/src/a.test.ts^[[2m > ^[[22mdoes a thing'),
      line('Run npx vitest run --project=core --project=site', '\x1b[41m FAIL \x1b[49m weasel-ui packages/ui/src/b.test.tsx > another'),
      line('Run npx vitest run --project=core --project=site', ' FAIL  core packages/core/src/a.test.ts > a second case'),
      line('Run npx vitest run --project=core --project=site', '   ✓ packages/core/src/c.test.ts passes'),
    ].join('\n');
    expect(failedFilesInCiLog(log)).toEqual(['packages/core/src/a.test.ts', 'packages/ui/src/b.test.tsx']);
  });

  it("leaves out the steps GitHub's runners spoil", () => {
    const log = [
      line('Run npm run test:browser', ' FAIL  browser (chromium) packages/labkit/src/lab/presentation.browser.test.tsx > refits'),
      line('Run npm run test:stories:forge', ' FAIL  forge packages/forge/src/x.test.ts'),
      line('Run npm run test:e2e:draw', ' FAIL  apps/draw/tests/e2e/y.test.ts'),
    ].join('\n');
    expect(failedFilesInCiLog(log)).toEqual([]);
  });
});
