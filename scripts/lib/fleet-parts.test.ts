import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { runSuite, shouldPlaceAgain, stopReason, wantsSplit } from './fleet-parts.mjs';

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

  /** Runs a two-part suite where `browser` finds its node too loaded and `rest` runs until killed. */
  const tooLoaded = async ({ restPlacedLate = false } = {}) => {
    const tree = mkdtempSync(join(tmpdir(), 'parts-'));
    mkdirSync(join(tree, '.onto'));
    writeFileSync(join(tree, '.onto/tests'), 'run: vitest run --project=core --project=browser\n');
    const killed: string[] = [];
    let end: (status: number) => void = () => {};
    const ended = new Promise<number>((done) => (end = done));
    const launch = async (args: string[], { onJob }: { onJob(job: { id: string; node: string }): void }) => {
      const part = args[args.indexOf('--part') + 1]!;
      if (part === 'rest' && restPlacedLate) await new Promise((done) => setTimeout(done, 0));
      onJob({ id: part, node: 'n' });
      return part === 'browser' ? 75 : ended;
    };
    const kill = (id: string) => {
      killed.push(id);
      end(1);
    };
    const jobs: string[] = [];
    const status = await runSuite({ tree, base: 'b', scope: 'full', ontoArgs: [], say: () => {}, jobs, launch, kill });
    rmSync(tree, { recursive: true });
    return { status, killed, jobs };
  };

  it('stops the other part when one finds its node too loaded, and says so for the run', async () => {
    const run = await tooLoaded();
    expect(run.status).toBe(75);
    expect(run.killed).toEqual(['rest']);
    expect([...run.jobs].sort()).toEqual(['browser', 'rest']);
  });

  it('stops a part placed only after the other found its node too loaded', async () => {
    expect((await tooLoaded({ restPlacedLate: true })).killed).toEqual(['rest']);
  });

  it('places a too-loaded run again once, and no other run', () => {
    expect(shouldPlaceAgain(75, 1)).toBe(true);
    expect(shouldPlaceAgain(75, 2)).toBe(false);
    expect(shouldPlaceAgain(1, 1)).toBe(false);
    expect(shouldPlaceAgain(0, 1)).toBe(false);
  });
});
