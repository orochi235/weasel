/** What a caller keeps beside the scene, told whether the edit it was made in stood: `Scene.whenLanded`. */

/** What {@link Landings.add} takes; see `Scene.whenLanded`. */
export interface SceneLandingHooks {
  /** Runs once the outermost edit open now has landed, or at once when none is. */
  commit?: () => void;
  /** Runs instead of `commit` when the edit it was registered in, or any around it, is taken back. */
  revert?: () => void;
}

export interface Landings {
  add(hooks: SceneLandingHooks): void;
  /** Mark what is waiting; the answer cuts what was added since, its reverts left for `takeBack`. */
  savepoint(): () => void;
  /** Run `fn`, which takes an edit back, with what it adds dropped: the edit it would wait on never landed. */
  unwinding<T>(fn: () => T): T;
  /** Run the reverts cut so far, newest first. */
  takeBack(): void;
  /** Once an edit has closed: run what it cut, then the commits it leaves waiting, unless another edit is still
   *  open around it. */
  land(): void;
}

/** `open` answers whether any edit is running; `around` runs each deferred call as a listener's is run. */
export function createLandings(open: () => boolean, around: (fn: () => void) => void): Landings {
  let waiting: SceneLandingHooks[] = [];
  let cut: (() => void)[] = [];
  let unwinding = 0;

  function run(fn: () => void): void {
    try {
      around(fn);
    } catch (err) {
      console.error('weasel: a whenLanded hook threw', err);
    }
  }
  function takeBack(): void {
    if (cut.length === 0) return;
    const due = cut;
    cut = [];
    for (const revert of due) run(revert);
  }

  return {
    add(hooks) {
      if (unwinding > 0) return;
      if (open()) waiting.push(hooks);
      else hooks.commit?.();
    },
    savepoint() {
      const length = waiting.length;
      return () => {
        while (waiting.length > length) {
          const { revert } = waiting.pop()!;
          if (revert) cut.push(revert);
        }
      };
    },
    unwinding(fn) {
      unwinding++;
      try {
        return fn();
      } finally {
        unwinding--;
      }
    },
    takeBack,
    land() {
      if ((cut.length === 0 && waiting.length === 0) || open()) return;
      takeBack();
      const due = waiting;
      waiting = [];
      for (const { commit } of due) if (commit) run(commit);
    },
  };
}
