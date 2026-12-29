import { createMemoryAdapter } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { labPrefix, valueRecord } from './labRecords';
import { holdRecords } from './labStorage';
import { openLabStore } from './openLabStore';

describe('holdRecords', () => {
  it('gives a lab and a persistence on one key and storage the same records, closed by the last', async () => {
    const storage = createMemoryAdapter();
    const lab = await openLabStore({ storageKey: 'k', storage });
    const persistence = await holdRecords(storage, labPrefix('k'));
    const tab = valueRecord(null, 'tab');
    lab.records.set(tab, 'color');
    expect(persistence.get(tab)).toBe('color');
    persistence.set(tab, 'shape');
    expect(lab.records.get(tab)).toBe('shape');

    await lab.close();
    expect(persistence.writable).toBe(true);
    expect(await persistence.close()).toBe(true);
    expect(persistence.writable).toBe(false);
  });

  it('opens a fresh cache once every holder has closed', async () => {
    const storage = createMemoryAdapter();
    const first = await holdRecords(storage, 'p:');
    await first.close();
    const second = await holdRecords(storage, 'p:');
    expect(second.writable).toBe(true);
    await second.close();
  });
});

it('waits for the final write when the adapter reopens the cache synchronously', async () => {
  const memory = createMemoryAdapter();
  let reopening: ReturnType<typeof holdRecords> | undefined;
  const storage = {
    ...memory,
    set: (key: string, value: unknown) => {
      reopening ??= holdRecords(storage, 'p:');
      return memory.set(key, value);
    },
  };
  const first = await holdRecords(storage, 'p:');
  first.set('value', 'saved');
  await first.close();
  const second = await reopening;
  expect(second?.writable).toBe(true);
  expect(second?.get('value')).toBe('saved');
  await second?.close();
});
