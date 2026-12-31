import type { RecordChange } from './records';

type DeliverChanges = (changes: RecordChange[], writer?: unknown) => void;

/** `emit`, a batch raised while a pass is running delivered once that pass ends, so every listener hears changes in
 *  the order they were made and ends on the value the cache holds: a listener writing the record it is told of would
 *  otherwise have the listeners after it hear its write, then the older change. `notices` counts them. */
export function inOrder(emit: DeliverChanges): { emit: DeliverChanges; notices: { raised: number; told: number } } {
  const notices = { raised: 0, told: 0 };
  const waiting: Parameters<DeliverChanges>[] = [];
  let delivering = false;
  return {
    notices,
    emit: (...batch) => {
      waiting.push(batch);
      notices.raised++;
      if (delivering) return;
      delivering = true;
      try {
        for (let next = waiting.shift(); next; next = waiting.shift()) {
          emit(...next);
          notices.told++;
        }
      } finally {
        delivering = false;
      }
    },
  };
}
