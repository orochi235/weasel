import { act, renderHook } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { expect, it } from 'vitest';
import type { PrefGroup, PrefLineage } from '@weasel-js/prefs-schema';
import { usePrefsState, usePrefsStore } from './react';

const SCHEMA = {
  name: 'Gates',
  admits: ['where'],
  children: { max: { kind: 'number', name: 'Max', description: '', default: 40, scopes: [{ selector: 'where' }] } },
} satisfies PrefGroup;

it('opens its store with the lineage given, hands it to the form, and lets go of it on unmount', async () => {
  let listening = 0;
  const lineage: PrefLineage = {
    where: {
      parentOf: (id) => (id === 'ui' ? 'weasel' : undefined),
      subscribe: () => {
        listening++;
        return () => void listening--;
      },
    },
  };
  const storage = createMemoryAdapter(new Map([['p.max', { $by: 'where', $in: { weasel: 20 } }]]));
  const { result, unmount } = renderHook(() => {
    const store = usePrefsStore(SCHEMA, { storage, prefix: 'p.', lineage });
    return { store, form: usePrefsState(store).form };
  });
  expect(result.current.store.get('max', { at: { where: 'ui' } })).toBe(20);
  expect(result.current.form.chainOf?.('where', 'ui')).toEqual(['ui', 'weasel']);
  expect(listening).toBe(1);
  unmount();
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(listening).toBe(0);
});
