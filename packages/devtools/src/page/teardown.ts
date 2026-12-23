/** Run every one of `steps`. One that throws goes to `console.error`, as a throwing subscriber does, and stops none
 *  after it: each undoes something else, and a teardown is never retried. */
export function runAll(steps: Iterable<() => void>): void {
  for (const step of steps) {
    try {
      step();
    } catch (err) {
      console.error('weasel: a devtools teardown step threw', err);
    }
  }
}
