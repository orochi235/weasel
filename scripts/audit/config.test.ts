import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { blameStep } from '../../.skulkr/config.mjs';

const step = 'the checks ci.yml runs as steps > npm run lint -w @weasel-js/labkit';
const summary = (diagnostics: string) => [
  `fleet-fail: gate scripts/ci-checks.gate.ts :: ${step}`,
  ' ✓  labkit  packages/labkit/src/a.test.ts (1 test) 3ms',
  ` FAIL   gate  scripts/ci-checks.gate.ts > ${step}`,
  'AssertionError: /work/weasel-wt3/packages/labkit/biome.jsonc:2:14 deserialize ━━━━━━',
  '',
  '  i The configuration schema version does not match the CLI version 2.6.8',
  'src/canvas/Stack.test.tsx:28:11 lint/style/noNonNullAssertion ━━━━━━',
  '',
  '  ! Forbidden non-null assertion.',
  diagnostics,
  'Found 1 error.',
  '⎯⎯⎯⎯⎯⎯⎯⎯[1/1]⎯',
  ' FAIL   gate  scripts/other.gate.ts > src/elsewhere.ts format ━━━',
].join('\n');

describe('blameStep', () => {
  it("lays a failed package lint at the files biome's report marks as errors", () => {
    const text = summary(['src/lab/LabZoom.tsx format ━━━━━━', '', '  × Formatter would have printed the following content:'].join('\n'));
    expect(blameStep(text, step)).toEqual(['packages/labkit/src/lab/LabZoom.tsx']);
  });

  it('lays it at the whole package when the report hides its error behind the diagnostic limit', () => {
    expect(blameStep(summary('Diagnostics not shown: 167.'), step)).toEqual(['packages/labkit']);
  });

  it("still reads check:unnameable's packages for its own step", () => {
    const text = ['fleet-fail: post npm run check:unnameable', '  @weasel-js/geom: names a type it does not export'].join('\n');
    expect(blameStep(text, 'npm run check:unnameable')).toEqual(['packages/geom']);
  });

  it("lays check:idle-deps at the package declaring the dependency it never imports", () => {
    const text = [
      'fleet-fail: postbuild npm run check:idle-deps',
      'postbuild|     check:idle-deps — a package declares a sibling nothing it ships names:',
      'postbuild|       @weasel-js/d3   @weasel-js/geom',
      'postbuild| ci-run:  8/17 ok       0.5s  npm run check:react-free',
    ].join('\n');
    expect(blameStep(text, 'npm run check:idle-deps')).toEqual(['packages/d3']);
  });
});

describe('the fixer verify', () => {
  it("checks the changed packages' types last, built first, failing the verify but not stopping the tests", async () => {
    const { default: cfg } = await import('../../.skulkr/config.mjs');
    const command: string = cfg.checks.verify.command;
    expect(command).toMatch(/; npm run -s check:unnameable -- --build \{files\} \|\| \{ echo "skulkr: failed step: check:unnameable"; s=1; \}; exit \$s$/);
  });

  it("runs ci.yml's checks for a repair only where they failed, and only those", async () => {
    const { default: cfg } = await import('../../.skulkr/config.mjs');
    const bin = mkdtempSync(join(tmpdir(), 'weasel-verify-'));
    try {
      writeFileSync(join(bin, 'npx'), '#!/bin/bash\nprintf "[%s]" "$@"; echo\n', { mode: 0o755 });
      const run = (files: string, tests = '') => execFileSync('/bin/bash', ['-c', cfg.checks.verify.repair.command.replaceAll('{files}', '$VERIFY_FILES')], {
        env: { PATH: `${bin}:/usr/bin:/bin`, VERIFY_FILES: files, VERIFY_TESTS: tests }, encoding: 'utf8',
      }).trim().split('\n');
      expect(run('a.ts b.test.ts')).toEqual([expect.stringMatching(/^\[vitest\]\[related\].*\[a\.ts\]\[b\.test\.ts\]$/)]);
      expect(run('a.ts scripts/ci-checks.gate.ts', 'npm run lint|npm run typecheck').at(-1)).toBe('[vitest][run][--project=gate][scripts/ci-checks.gate.ts][-t][npm run lint|npm run typecheck]');
    } finally {
      rmSync(bin, { recursive: true, force: true });
    }
  });
});
