import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

let active = 0;
let absentAtRest = false;

/** Runs `body` with a `name` command first on the PATH that never answers. Calls may overlap. POSIX only. */
export async function withStalledCommand<T>(name: string, body: () => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'forge-stalled-'));
  writeFileSync(join(dir, name), '#!/bin/sh\nexec /bin/sleep 30\n', { mode: 0o755 });
  const path = process.env.PATH;
  if (active++ === 0) absentAtRest = path === undefined;
  // POSIX reads an empty segment as the current directory, so an absent PATH adds none.
  process.env.PATH = path === undefined ? dir : `${dir}${delimiter}${path}`;
  try {
    return await body();
  } finally {
    active -= 1;
    const left = (process.env.PATH ?? '').split(delimiter).filter((entry) => entry !== dir);
    if (left.length === 0 && absentAtRest) delete process.env.PATH;
    else process.env.PATH = left.join(delimiter);
    rmSync(dir, { recursive: true, force: true });
  }
}
