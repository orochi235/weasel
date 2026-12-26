import { describe, expect, it } from 'vitest';
import { passCollector } from './fleet-passes.mjs';

const COMMIT = 'abc1234def5678';
const MATCH = `fleet-tree: 3 changed path(s) match ${COMMIT}`;
const HELD = 'fleet-tree: the tree held 1/aaa for the whole run';

const heardAll = (lines: Array<[string, string?]>) => {
  const c = passCollector(COMMIT);
  for (const [line, part] of lines) c.heard(line, part);
  return c;
};

describe('the passes a run records', () => {
  it('are a part’s passes once its tree matched the commit and held to the end', () => {
    const c = heardAll([[MATCH], ['fleet-pass: core a.test.ts b.test.ts'], [HELD]]);
    expect(c.passes()).toEqual([{ file: 'a.test.ts', project: 'core' }, { file: 'b.test.ts', project: 'core' }]);
  });

  it('leave out a file with any failure', () => {
    const c = heardAll([[MATCH], ['fleet-pass: core a.test.ts b.test.ts'], ['fleet-fail: draw b.test.ts :: x'], [HELD]]);
    expect(c.passes()).toEqual([{ file: 'a.test.ts', project: 'core' }]);
  });

  it('count nothing from a part that matched another commit, never held, went void or aborted', () => {
    expect(heardAll([['fleet-tree: 3 changed path(s) match fff'], ['fleet-pass: core a.test.ts'], [HELD]]).passes()).toEqual([]);
    expect(heardAll([[MATCH], ['fleet-pass: core a.test.ts']]).passes()).toEqual([]);
    const voided = heardAll([[MATCH], ['fleet-pass: core a.test.ts'], [HELD], ['fleet-tree: the tree changed during the run (a → b); this run is void, and none of its results count']]);
    expect(voided.passes()).toEqual([]);
    expect(voided.refused()).toEqual(['suite: void or aborted']);
    expect(heardAll([[MATCH], ['fleet-abort: x failed again'], ['fleet-pass: core a.test.ts'], [HELD]]).passes()).toEqual([]);
  });

  it('count nothing from a part stopped as too loaded, whose unreached tests read as passed', () => {
    const c = heardAll([[MATCH], ['weasel: too-loaded: 11 tests timed out, more than the 10 a run allows'], ['fleet-pass: core a.test.ts'], [HELD]]);
    expect(c.passes()).toEqual([]);
  });

  it('judge each part on its own lines', () => {
    const c = heardAll([
      [MATCH, 'rest'], ['fleet-pass: core a.test.ts', 'rest'], [HELD, 'rest'],
      [MATCH, 'browser'], ['fleet-pass: browser:chromium b.browser.test.ts', 'browser'],
    ]);
    expect(c.passes()).toEqual([{ file: 'a.test.ts', project: 'core' }]);
    expect(c.refused()).toEqual(['browser: the tree was not held to the end']);
  });
});
