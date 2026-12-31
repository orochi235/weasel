import type { RecordChange } from './records';

type DeliverChanges = (changes: RecordChange[], writer?: unknown) => void;

/** `emit`, a batch raised while a pass is running delivered once that pass ends, so every listener hears changes in
 *  the order they were made and ends on the value the cache holds: a listener writing the record it is told of would
 *  otherwise have the listeners after it hear its write, then the older change. */
export function inOrder(emit: DeliverChanges): DeliverChanges {
  const waiting: [RecordChange[], unknown][] = [];
  let delivering = false;
  return (changes, writer) => {
    if (changes.length === 0) return;
    if (delivering) {
      waiting.push([changes, writer]);
      return;
    }
    delivering = true;
    try {
      emit(changes, writer);
      for (let next = waiting.shift(); next; next = waiting.shift()) emit(...next);
    } finally {
      delivering = false;
    }
  };
}
