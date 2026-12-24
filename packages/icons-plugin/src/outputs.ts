import { existsSync, realpathSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { nearestExisting } from './tables.ts';

interface Output {
  readonly dir?: string;
  readonly file?: string;
}

/** `path` with every link in it followed, as far as it exists. */
function realPath(path: string): string {
  const at = nearestExisting(path);
  return join(realpathSync(at), relative(at, path));
}

const within = (path: string, dir: string) => path === dir || path.startsWith(dir.endsWith(sep) ? dir : dir + sep);

/** Where a build writes, and so which directories its watcher cannot be given. */
export function buildOutputs() {
  const dirs = new Set<string>();
  const add = ({ dir, file }: Output) => void dirs.add(resolve(dir ?? (file ? dirname(file) : 'dist')));
  return {
    /** rolldown's hook, run for each output before the first build. */
    outputOptions: (output: Output) => add(output),
    /** rollup's hook: its `outputOptions` runs only once a build is done, but a watch build's input options hold every output. */
    options(input: object) {
      const { output = [] } = input as { output?: Output | Output[] };
      for (const o of [output].flat()) add(o);
    },
    /**
     * The directory to watch for `file`, which is missing: the nearest there is in `pkg`, since a watcher can pass over a
     * path that does not exist. None when the build writes there, or where is unknown: each build would start the next.
     */
    dirFor(file: string, pkg: string): string | undefined {
      if (dirs.size === 0 || existsSync(file)) return undefined;
      const dir = nearestExisting(file, pkg);
      const real = realPath(dir);
      return [...dirs].map(realPath).some((out) => within(out, real) || within(real, out)) ? undefined : dir;
    },
  };
}
