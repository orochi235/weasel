type Save = (current: () => boolean) => Promise<boolean>;

interface Waiting {
  save: Save | null;
  finish(result: Promise<boolean | undefined> | undefined): void;
}

interface Turn {
  done: Promise<void>;
  waiting?: Waiting;
  overlap: boolean;
  generation: { current: boolean };
}

export type SessionTurns = Map<string, Turn>;

/** Autosaves replace only another waiting autosave. Explicit writes keep their place in the queue. */
export function inTurn(
  turns: SessionTurns, key: string, save: Save,
  mode: { autosave: boolean; immediate: boolean; overlap: boolean },
): Promise<boolean | undefined> {
  const before = turns.get(key);
  const alongside = mode.immediate && mode.overlap && before?.overlap;
  if (!alongside && before?.waiting && mode.autosave) {
    before.overlap &&= mode.overlap;
    const waiting = before.waiting;
    waiting.finish(undefined);
    return new Promise((resolve) => {
      waiting.save = save;
      waiting.finish = resolve;
    });
  }

  const generation = alongside || !before ? { current: true } : before.generation;
  const current = () => generation.current;
  let finish: Waiting['finish'] = () => {};
  const result = new Promise<boolean | undefined>((resolve) => { finish = resolve; });
  const finished = result.then(() => {}, () => {});
  const done = before ? Promise.all([before.done, finished]).then(() => {}) : finished;
  const turn: Turn = { generation, overlap: mode.overlap && (before?.overlap ?? true), done };
  turns.set(key, turn);
  void done.then(() => {
    if (turns.get(key) === turn) turns.delete(key);
  });

  if (alongside) {
    before.generation.current = false;
    if (before.waiting) {
      before.waiting.save = null;
      before.waiting.finish(undefined);
    }
    finish(save(current));
  } else if (before && mode.autosave) {
    const waiting: Waiting = { save, finish };
    turn.waiting = waiting;
    void before.done.then(() => {
      delete turn.waiting;
      waiting.finish(current() ? waiting.save?.(current) : undefined);
    });
  } else {
    finish(before ? before.done.then(() => save(current)) : save(current));
  }
  return result;
}
