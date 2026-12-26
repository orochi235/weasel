import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = (name: string) => resolve(__dirname, 'e2e', name);
const run = (name: string, ...args: string[]) => spawnSync(process.execPath, [script(name), ...args], { encoding: 'utf8', timeout: 20_000 });

describe.each(['smoke.mjs', 'csf.mjs'])('forge e2e %s', (name) => {
  it('prints its usage and exits 0 on --help and -h', () => {
    for (const flag of ['--help', '-h']) {
      const { status, stdout, stderr } = run(name, flag);
      expect(status, stderr).toBe(0);
      expect(stdout).toMatch(/usage: node apps\/forge\/e2e\//);
    }
  });

  it('refuses a flag it does not know before running anything', () => {
    const { status, stderr } = run(name, '--expect-persist');
    expect(status).toBe(2);
    expect(stderr).toMatch(/--expect-persist/);
  });

  it('refuses more positionals than its usage declares before running anything', () => {
    const { status, stderr } = run(name, 'http://[::1]:1/', 'shot.png', 'extra.png');
    expect(status).toBe(2);
    expect(stderr).toMatch(/at most 2 positional/);
    expect(stderr).toMatch(/usage: node apps\/forge\/e2e\//);
  });
});

describe('forge e2e smoke.mjs --expect-persisted', () => {
  it('refuses to run without the profile that would hold the trial', () => {
    for (const profile of [[], ['--profile=']]) {
      const { status, stderr } = run('smoke.mjs', '--expect-persisted', ...profile);
      expect(status).toBe(2);
      expect(stderr).toMatch(/needs the --profile/);
    }
  });
});
