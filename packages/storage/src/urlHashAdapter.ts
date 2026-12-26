import { jsonLossWarner, parse, sameStored, toJson } from './json';
import type { StorageAdapter } from './types';
import { createUrlHashRecords } from './urlHashRecords';

const warnLoss = jsonLossWarner('the URL fragment');
const records = createUrlHashRecords((held) => warnLoss.prune((key) => held.has(key)));

function write(key: string, value: unknown): void {
  const held = records.read();
  const landed = warnLoss.writing(key, value, () => held.has(key));
  records.edit(key, value === undefined ? undefined : toJson(value));
  landed();
}

/** Persist into the URL fragment, so the page's link carries its state and can
 *  be shared or bookmarked. Changes to the fragment made elsewhere — a pasted
 *  link, back and forward — arrive through `hashchange`. */
export const urlHashAdapter: StorageAdapter = {
  get: async (key) => {
    const raw = records.read().get(key);
    return raw === undefined ? undefined : parse(raw);
  },
  list: async (prefix) =>
    [...records.read()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, raw]): [string, unknown] => [key, parse(raw)]),
  set: async (key, value) => {
    if (value === undefined) return urlHashAdapter.delete(key);
    write(key, value);
  },
  delete: async (key) => write(key, undefined),
  sameStored,
  subscribe: records.subscribe,
};
