import { delimiter } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { withStalledCommand } from './stalledCommand';

let before: string | undefined;
beforeEach(() => {
  before = process.env.PATH;
});
afterEach(() => {
  if (before === undefined) delete process.env.PATH;
  else process.env.PATH = before;
});

/** A call held open until `end`, with the directory it put on the PATH. */
function hold(name: string) {
  let release = () => {};
  const done = withStalledCommand(name, () => new Promise<void>((resolve) => { release = resolve; }));
  const dir = process.env.PATH!.split(delimiter)[0]!;
  return { dir, end: () => (release(), done) };
}

for (const path of ['/usr/bin:/bin', undefined]) {
  for (const order of ['first', 'second'] as const) {
    it(`puts a PATH of ${path} back when the ${order} of two overlapping calls ends first`, async () => {
      if (path === undefined) delete process.env.PATH;
      else process.env.PATH = path;
      const calls = [hold('one'), hold('two')];
      const [ends, stays] = order === 'first' ? calls : calls.reverse();
      await ends!.end();
      expect(process.env.PATH).toBe([stays!.dir, ...(path === undefined ? [] : [path])].join(delimiter));
      await stays!.end();
      expect(process.env.PATH).toBe(path);
      expect('PATH' in process.env).toBe(path !== undefined);
    });
  }
}
