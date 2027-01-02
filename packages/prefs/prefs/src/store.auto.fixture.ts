/** The schema and store the auto tests share, plain and property-based. */
import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { createPrefsStore } from './store';

export const SCHEMA = {
  name: 'Test',
  children: {
    view: {
      name: 'View',
      resettable: true,
      children: {
        // Opts in, starts pinned at its default, and reads its `auto.value` while auto.
        size: { kind: 'number', name: 'Size', description: '', default: 10, min: 0, max: 100, auto: { value: 40 } },
        // Opts in and starts auto, with no `auto.value`: it reads `undefined` while auto, never its default.
        gap: { kind: 'number', name: 'Gap', description: '', default: 4, min: 0, max: 100, auto: { on: true } },
        // Declares no `auto`: never auto.
        grid: { kind: 'boolean', name: 'Grid', description: '', default: true },
      },
    },
    // Opts in with neither field.
    name: { kind: 'string', name: 'Name', description: '', default: 'untitled', auto: {} },
  },
} satisfies PrefGroup;

export type Path = 'view.size' | 'view.gap' | 'view.grid' | 'name';

export const make = (backing = new Map<string, unknown>()) => {
  const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
  return { cache, backing, store: createPrefsStore(SCHEMA, cache) };
};
