/** Sets keys of its own in a settings file: `<path> <prefix> <how many>`, as a process beside others doing the same.
 *  Test-only: `prefsFile.processes.test.ts` runs it. */
import { prefsFile } from './prefsFile';

const [path, prefix, count] = process.argv.slice(2);
const storage = prefsFile(path!);
// Heard as well, so that a watcher left running would keep the process from ending.
storage.subscribe!('', () => {});
for (let i = 0; i < Number(count); i++) {
  // One refused for the lock is tried again, as a store does.
  for (;;) {
    try {
      await storage.set(`${prefix}${i}`, i);
      break;
    } catch (error) {
      console.error(String(error));
    }
  }
}
