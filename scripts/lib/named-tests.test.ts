import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { namedTests } from './named-tests.mjs';

const root = mkdtempSync(join(tmpdir(), 'named-tests-'));
mkdirSync(join(root, '.github/workflows'), { recursive: true });
writeFileSync(join(root, '.github/workflows/ci.yml'), [
  'jobs:', '  test:', '    steps:', '      - run: npm run typecheck', '      - run: npm run check:needs', '      - run: npm run build', '',
].join('\n'));
writeFileSync(join(root, 'a.test.ts'), '');

it('parts the names a failing run prints into test files and checks', () => {
  expect(namedTests(root, ['typecheck', 'a.test.ts', 'check:needs'])).toEqual({ files: ['a.test.ts'], checks: ['typecheck', 'check:needs'] });
  expect(namedTests(root, ['typecheck'])).toEqual({ files: [], checks: ['typecheck'] });
});

it('refuses a name that is neither, which would otherwise pass by running nothing', () => {
  expect(() => namedTests(root, ['a.test.ts', 'b.test.ts'])).toThrow('--tests names neither a file nor a check ci.yml runs: b.test.ts');
});
