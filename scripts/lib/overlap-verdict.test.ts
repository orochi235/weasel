import { describe, expect, it } from 'vitest';
import type { LoadReport } from './load-reruns.mjs';
import { endsOf, nextStep, settledBy, stopOf, type End } from './overlap-verdict.mjs';

const clean: LoadReport = {
  networkChanged: false, tooLoaded: false, files: [], failedFiles: [], unplaced: false, otherFailures: false, timedOut: [],
};
/** The report of a process where `test` timed out in each of `files`, and nothing else failed. */
const slow = (...files: string[]): LoadReport => ({
  ...clean, failedFiles: files, timedOut: files.map((file) => ({ file, failed: ['slow'] })),
});
const end = (part: string, over: Partial<End> = {}): End => ({ part, code: 0, signal: null, told: false, report: clean, ...over });
const red = (report: LoadReport | null, part = 'the rest part') => end(part, { code: 1, report });

/** Steps to the exit status, answering each rerun with the next of `reruns`. */
const drive = (runs: End[], reruns: End[] = [], toldToStop = false) => {
  const print: string[] = [];
  const asked: string[][] = [];
  for (;;) {
    const step = nextStep({ runs, reruns: reruns.slice(0, asked.length), toldToStop });
    print.push(...step.print);
    if (step.status !== undefined) return { status: step.status, asked, named: print.filter((l) => l.startsWith('weasel: load-failure ')), print };
    if (asked.length === reruns.length) throw new Error(`asked for a rerun of ${step.rerun!.files} the test gave no answer for`);
    asked.push(step.rerun!.files);
  }
};

describe('the exit status of an overlapped run', () => {
  it('is 0 when every process passed, and a process\'s own code when nothing can settle it', () => {
    expect(drive([end('the rest part'), end('the browser part')])).toMatchObject({ status: 0, asked: [] });
    expect(drive([end('the rest part'), red({ ...clean, otherFailures: true }, 'the browser part')])).toMatchObject({ status: 1, asked: [] });
    expect(drive([red(null)])).toMatchObject({ status: 1, asked: [] });
  });

  it('is 0 when the files that timed out pass alone, naming each test', () => {
    const run = drive([end('the browser part'), red(slow('a.test.ts', 'b.test.ts'))], [end('its rerun')]);
    expect(run).toMatchObject({ status: 0, asked: [['a.test.ts', 'b.test.ts']] });
    expect(run.named).toEqual(['weasel: load-failure a.test.ts > slow', 'weasel: load-failure b.test.ts > slow']);
  });

  it('stays red when a rerun fails, naming only the files that passed in it', () => {
    const failedAgain = red({ ...clean, failedFiles: ['a.test.ts'], otherFailures: true });
    expect(drive([red(slow('a.test.ts'))], [failedAgain])).toMatchObject({ status: 1, named: [] });
    expect(drive([red(slow('a.test.ts', 'b.test.ts'))], [failedAgain])).toMatchObject({ status: 1, named: ['weasel: load-failure b.test.ts > slow'] });
  });

  it('names nothing from a failed rerun whose report does not say which files failed', () => {
    for (const report of [null, clean, { ...clean, failedFiles: ['a.test.ts'], unplaced: true }, { ...clean, failedFiles: ['a.test.ts'], voided: true }]) {
      expect(drive([red(slow('a.test.ts', 'b.test.ts'))], [red(report)])).toMatchObject({ status: 1, named: [] });
    }
  });

  it('stays red for a process that failed otherwise too, and still names what passed alone', () => {
    const run = drive([red({ ...slow('a.test.ts'), otherFailures: true })], [end('its rerun')]);
    expect(run).toMatchObject({ status: 1, asked: [['a.test.ts']], named: ['weasel: load-failure a.test.ts > slow'] });
  });

  it('is 75 when a process or a rerun was too loaded, whatever code it exited with, and runs nothing after', () => {
    const loaded = { ...clean, tooLoaded: true, otherFailures: true };
    expect(drive([red(slow('a.test.ts')), red(loaded)])).toMatchObject({ status: 75, asked: [] });
    expect(drive([red(slow('a.test.ts')), end('the browser part', { code: 75, report: null })])).toMatchObject({ status: 75, asked: [] });
    const both = [red(slow('a.test.ts')), red(slow('b.test.ts'))];
    expect(drive(both, [red(loaded)])).toMatchObject({ status: 75, asked: [['a.test.ts']], named: [] });
    expect(drive(both, [end('its rerun', { code: 75, report: null })])).toMatchObject({ status: 75, asked: [['a.test.ts']] });
  });

  it('is 70 when a process or a rerun crashed, and runs nothing after', () => {
    const crashed = end('the rest part', { code: null, signal: 'SIGSEGV', report: null });
    expect(drive([crashed, red(slow('a.test.ts'))])).toMatchObject({ status: 70, asked: [] });
    expect(drive([red(slow('a.test.ts')), red(slow('b.test.ts'))], [crashed])).toMatchObject({ status: 70, asked: [['a.test.ts']], named: [] });
  });

  it('is red with nothing run again once told to stop, and says so', () => {
    const run = drive([red(slow('a.test.ts'))], [], true);
    expect(run).toMatchObject({ status: 1, asked: [], named: [] });
    expect(run.print).toEqual(['vitest-overlap: told to stop, so 1 file(s) are not run again']);
    const killed = end('the rest part', { code: null, signal: 'SIGTERM', told: true, report: null });
    expect(drive([killed], [], true)).toMatchObject({ status: 1, print: [] });
    expect(drive([red(slow('a.test.ts')), red(slow('b.test.ts'))], [end('its rerun')], true)).toMatchObject({ status: 1 });
  });

  it('reruns files a network change kept from loading, whose verdict stands in', () => {
    const dropped = red({ ...clean, networkChanged: true, files: ['n.browser.test.ts'], failedFiles: ['n.browser.test.ts'] });
    expect(drive([dropped], [end('its rerun')])).toMatchObject({ status: 0, asked: [['n.browser.test.ts']], named: [] });
    expect(drive([dropped], [red(clean)])).toMatchObject({ status: 1 });
  });
});

describe('the processes a rerun settles', () => {
  it('are those whose files all passed again, and none where a crash stopped the run', () => {
    const runs = [red(slow('a.test.ts')), red(slow('b.test.ts')), end('a third part')];
    expect(settledBy({ runs, reruns: [] })).toEqual([]);
    expect(settledBy({ runs, reruns: [end('its rerun'), red(slow('b.test.ts'))] })).toEqual([0]);
    expect(settledBy({ runs, reruns: [end('its rerun'), end('its rerun')] })).toEqual([0, 1]);
    expect(settledBy({ runs, reruns: [end('its rerun'), end('its rerun', { code: null, signal: 'SIGSEGV', report: null })] })).toEqual([]);
    expect(settledBy({ runs: [red({ ...slow('a.test.ts'), otherFailures: true })], reruns: [end('its rerun')] })).toEqual([]);
  });
});

describe('what stops a run', () => {
  it('is a crash, named with its signal and its process, but never a signal the process was sent', () => {
    expect(stopOf(end('the rest part', { code: null, signal: 'SIGSEGV' }))).toEqual({
      status: 70, line: 'weasel: vitest-crashed: SIGSEGV in the rest part', why: 'the rest part crashed (SIGSEGV)',
    });
    expect(stopOf(end('the rest part', { code: null, signal: 'SIGTERM', told: true }))).toBeUndefined();
    expect(stopOf(end('the rest part', { code: 1 }))).toBeUndefined();
  });
});

describe('processes beside one that stops the run', () => {
  /** Two processes that end when told to, or by the signal they are sent. */
  const pair = () =>
    ['the rest part', 'the browser part'].map((part) => {
      let finish: (over: Partial<End>) => void = () => {};
      const done = new Promise<End>((resolve) => (finish = (over) => resolve(end(part, over))));
      const signals: string[] = [];
      const stop = (signal: string) => {
        signals.push(signal);
        finish({ code: null, signal, told: true, report: null });
      };
      return { part, done, finish, signals, stop };
    });

  it('are stopped, saying why, whichever of them it is and however it says so', async () => {
    const stops: [Partial<End>, string][] = [
      [{ code: 75 }, 'found its node too loaded'],
      [{ code: 1, report: { ...clean, tooLoaded: true } }, 'found its node too loaded'],
      [{ code: null, signal: 'SIGSEGV', report: null }, 'crashed (SIGSEGV)'],
    ];
    for (const at of [0, 1]) {
      for (const [how, why] of stops) {
        const both = pair();
        const said: string[] = [];
        const ends = endsOf(both, (p) => p.done, (line) => said.push(line));
        both[at]!.finish(how);
        await ends;
        expect(both[1 - at]!.signals).toEqual(['SIGTERM']);
        expect(both[at]!.signals).toEqual([]);
        expect(said.at(-1)).toBe(`vitest-overlap: stopping ${both[1 - at]!.part}: ${both[at]!.part} ${why}`);
        expect(said.filter((l) => l.startsWith('weasel: vitest-crashed:'))).toHaveLength(how.signal ? 1 : 0);
      }
    }
  });

  it('are left alone when one merely fails, or once they have ended', async () => {
    const both = pair();
    const said: string[] = [];
    const ends = endsOf(both, (p) => p.done, (line) => said.push(line));
    both[0]!.finish({ code: 1 });
    await both[0]!.done;
    both[1]!.finish({ code: 75 });
    expect((await ends).map((e) => e.code)).toEqual([1, 75]);
    expect(both.flatMap((p) => p.signals)).toEqual([]);
    expect(said).toEqual([]);
  });
});
