// A run too loaded to trust: what it exits with, and how that stops the processes beside it. Imports nothing.

/** The exit code of a run stopped with more tests timed out than it allows (`scripts/vitest-timeout-retries.ts`). */
export const TOO_LOADED_EXIT = 75;

/** Resolves to every child's exit code, as `exited` gives them, sending the rest SIGTERM once one exits too loaded. */
export function exitCodes(children, exited) {
  let stopped = false;
  return Promise.all(
    children.map(async (child) => {
      const code = await exited(child);
      if (code === TOO_LOADED_EXIT && !stopped) {
        stopped = true;
        for (const other of children) if (other !== child) other.kill('SIGTERM');
      }
      return code;
    }),
  );
}
