/** Counterexamples the virtual module marker's property shrank to. */
import { describe, expect, it } from 'vitest';
import { iconCatalog } from './catalog.ts';
import { PREFIX, USED, markedVariant, resolvedId, variantMarker, variantOf } from './virtual.ts';

const { moduleFor, pattern: MARKER } = variantMarker();

describe('shrunk counterexamples', () => {
  it('carries a variant name holding a quote through its marker', () => {
    const found = [...moduleFor(`it's`).matchAll(MARKER)];
    expect(found.map(markedVariant)).toEqual([`it's`]);
  });
});

it('keeps the default module distinct from an empty named variant through build markers', () => {
  const roundTrip = (id: string) => {
    const variant = variantOf(resolvedId(id)!)!;
    return markedVariant([...moduleFor(variant).matchAll(MARKER)][0]!);
  };
  expect(roundTrip(PREFIX + '/')).toBe('');
  expect(roundTrip(PREFIX)).toBe(USED);
  const catalog = iconCatalog({});
  for (const dev of [true, false]) {
    expect(() => catalog.variant({}, roundTrip(PREFIX + '/'), dev)).toThrow(/names no custom variant/);
  }
});
