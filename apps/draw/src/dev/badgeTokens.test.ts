import { describe, expect, it } from 'vitest';
import { parseRoute } from '@weasel-js/core/routing';
import { TOKEN_SETS } from './badgeTokens';
import { GESTURE_CATALOG_KEYS } from './registryEntries';

const valuesOf = (id: string) => TOKEN_SETS.find((t) => t.id === id)!.entries.map((e) => e.value);

describe('TOKEN_SETS', () => {
  it('lists the gesture names the Gestures category shows', () => {
    expect(valuesOf('gesture')).toEqual(GESTURE_CATALOG_KEYS);
  });
});

describe('entry-kind token set', () => {
  it('lists the kind and trait labels the detail panels badge', () => {
    expect(valuesOf('entry-kind')).toEqual(['shape', 'properties-kind', 'op factory', 'properties']);
  });
});

describe('route token set', () => {
  it('describes the grammar its samples are written in', () => {
    const set = TOKEN_SETS.find((t) => t.id === 'route')!;
    expect(set.description).toContain('[phase] gesture(arg) => target +mod');
    for (const { value } of set.entries) expect(() => parseRoute(value)).not.toThrow();
  });
});
