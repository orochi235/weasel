import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { batchStatus, runSuite, shouldPlaceAgain, stopReason, wantsSplit } from './fleet-parts.mjs';

describe('the fleet run parts', () => {
  it('splits the browser project off only when the plan runs it and nothing pinned the run', () => {
    const plan = 'run: node scripts/vitest-overlap.mjs run --project=core --project=browser --project=gate';
    expect(wantsSplit(plan, ['--branch', 'x'], {})).toBe(true);
    expect(wantsSplit(plan, ['--node', 'studio'], {})).toBe(false);
    expect(wantsSplit(plan, ['--spread', '0'], {})).toBe(false);
    expect(wantsSplit(plan, [], { WEASEL_FLEET_SPLIT: '0' })).toBe(false);
    expect(wantsSplit('run: npx vitest --project=core', [], {})).toBe(false);
  });

  it('reads why it was stopped from the file its parent named, and nothing when there is none', () => {
    const dir = mkdtempSync(join(tmpdir(), 'stop-why-'));
    const file = join(dir, 'why');
    expect(stopReason({})).toBeUndefined();
    expect(stopReason({ WEASEL_STOP_WHY: file })).toBeUndefined();
    writeFileSync(file, 'postbuild failed (1)\n');
    expect(stopReason({ WEASEL_STOP_WHY: file })).toBe('postbuild failed (1)');
    rmSync(dir, { recursive: true });
  });

  /**
   * Runs a two-part suite: `browser` prints `line` and ends `status`, and `rest` runs until killed, or ends `rest`
   * first. The browser part ends once the rest has started, or before it is placed when `restPlacedLate`.
   */
  const suite = async ({ status, line, rest, restPlacedLate = false }: { status: number; line?: string; rest?: number; restPlacedLate?: boolean }) => {
    const tree = mkdtempSync(join(tmpdir(), 'parts-'));
    mkdirSync(join(tree, '.onto'));
    writeFileSync(join(tree, '.onto/tests'), 'run: vitest run --project=core --project=browser\n');
    const killed: string[] = [];
    const ended: [string, number][] = [];
    let end: (status: number) => void = () => {};
    const killedWith = new Promise<number>((done) => (end = done));
    const tick = () => new Promise((done) => setTimeout(done, 5));
    const launch = async (args: string[], { onJob, onLine }: { onJob(job: { id: string; node: string }): void; onLine(line: string): void }) => {
      const part = args[args.indexOf('--part') + 1]!;
      if (part === 'rest' && restPlacedLate) await tick();
      onJob({ id: part, node: 'n' });
      if (part === 'rest') return rest ?? killedWith;
      if (rest !== undefined) await tick();
      if (line) onLine(line);
      return status;
    };
    const kill = (id: string, why: string) => {
      killed.push(`${id}: ${why}`);
      end(130);
    };
    const jobs: string[] = [];
    const said: string[] = [];
    const onEnd = (part: string, code: number) => ended.push([part, code]);
    const run = await runSuite({ tree, base: 'b', scope: 'full', ontoArgs: [], say: (l: string) => said.push(l), jobs, launch, kill, onEnd });
    rmSync(tree, { recursive: true });
    return { ...run, killed, jobs, said, ended };
  };
  const LOADED = { status: 75, line: 'weasel: too-loaded: 11 tests timed out, more than the 10 a run allows' };
  const CRASHED = { status: 70, line: 'weasel: vitest-crashed: SIGSEGV in the browser part' };
  const loadedWhy = 'the browser part found its node too loaded: 11 tests timed out, more than the 10 a run allows';
  const crashedWhy = 'vitest crashed (SIGSEGV in the browser part)';

  it('stops the other part when one finds its node too loaded, and says so for the run', async () => {
    const run = await suite(LOADED);
    expect(run).toMatchObject({ status: 75, why: loadedWhy, killed: [`rest: ${loadedWhy}`] });
    expect(run.said).toContain(`stopping rest job rest: ${loadedWhy}`);
    expect([...run.jobs].sort()).toEqual(['browser', 'rest']);
  });

  it('stops the other part when one crashes', async () => {
    expect(await suite(CRASHED)).toMatchObject({ status: 70, why: crashedWhy, killed: [`rest: ${crashedWhy}`] });
  });

  it('stops a part placed only after the other stopped', async () => {
    expect((await suite({ ...LOADED, restPlacedLate: true })).killed).toEqual([`rest: ${loadedWhy}`]);
    expect((await suite({ ...CRASHED, restPlacedLate: true })).killed).toEqual([`rest: ${crashedWhy}`]);
  });

  it('takes a stop over the other part, already red or already passed, and stops nothing that has ended', async () => {
    for (const stop of [LOADED, CRASHED]) {
      for (const rest of [1, 0]) expect(await suite({ ...stop, rest })).toMatchObject({ status: stop.status, killed: [] });
    }
  });

  it('says only what is known of a stop whose line never came', async () => {
    expect((await suite({ status: 75 })).why).toBe('the browser part exited 75 without saying why (onto exits 75 for a job its node lost)');
    expect((await suite({ status: 70 })).why).toBe('vitest crashed in the browser part');
  });

  it('tells each part\'s status as it ends, and fails with a part\'s own when none stopped', async () => {
    const run = await suite({ status: 1, rest: 0 });
    expect(run.ended).toEqual([['rest', 0], ['browser', 1]]);
    expect(run).toMatchObject({ status: 1, why: undefined, killed: [] });
    expect(await suite({ status: 0, rest: 0 })).toMatchObject({ status: 0, why: undefined });
  });

  it('places a run that stopped short again once, and no other run', () => {
    for (const status of [75, 70]) {
      expect(shouldPlaceAgain(status, 1)).toBe(true);
      expect(shouldPlaceAgain(status, 2)).toBe(false);
    }
    expect(shouldPlaceAgain(1, 1)).toBe(false);
    expect(shouldPlaceAgain(0, 1)).toBe(false);
  });
});

describe('a batch\'s exit status', () => {
  it('is 0 only when every run passed', () => {
    expect(batchStatus([0, 0])).toBe(0);
    expect(batchStatus([0, 'stopped'])).toBe(1);
  });

  it('is a run\'s 75 or 70 where nothing failed for another reason, and 1 where something did', () => {
    expect(batchStatus([75, 'stopped'])).toBe(75);
    expect(batchStatus([70, 'not started'])).toBe(70);
    expect(batchStatus([70, 0])).toBe(70);
    expect(batchStatus([75, 1])).toBe(1);
    expect(batchStatus(['stopped', 1])).toBe(1);
    expect(batchStatus([2, 'stopped'])).toBe(1);
  });
});
