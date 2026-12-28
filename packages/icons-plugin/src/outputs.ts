import { existsSync, realpathSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { nearestExisting } from './tables.ts';

interface WatchContext {
  readonly meta: { readonly watchMode: boolean };
}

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
  const files = new Set<string>();
  /** Whether a watcher can be given `dir`: not when the build writes in or around it, or where is unknown, since each build would start the next. */
  const quiet = (dir: string) => {
    const real = realPath(dir);
    return (dirs.size > 0 || files.size > 0)
      && ![...dirs].map(realPath).some((out) => within(out, real) || within(real, out))
      && ![...files].map(realPath).some((out) => within(out, real));
  };
  const add = ({ dir, file }: Output) => {
    if (dir || !file) dirs.add(resolve(dir ?? 'dist'));
    else {
      files.add(resolve(file));
      files.add(resolve(file + '.map'));
    }
  };
  return {
    /** rolldown's hook, run for each output before the first build. */
    outputOptions(this: WatchContext, output: Output) {
      if (this.meta.watchMode) add(output);
    },
    /** rollup's hook: its `outputOptions` runs only once a build is done, but a watch build's input options hold every output. */
    options(this: WatchContext, input: object) {
      if (!this.meta.watchMode) return;
      const { output = [] } = input as { output?: Output | Output[] };
      for (const o of [output].flat()) add(o);
    },
    closeWatcher() {
      dirs.clear();
      files.clear();
    },
    /**
     * The directory to watch for `file`, which is missing: the nearest there is in `pkg`, since a watcher can pass over a
     * path that does not exist. None when the build writes there.
     */
    dirFor(file: string, pkg: string): string | undefined {
      if (existsSync(file)) return undefined;
      const dir = nearestExisting(file, pkg);
      return quiet(dir) ? dir : undefined;
    },
    quiet,
  };
}
