import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { NEW_TEXT, parseFileText, withEntries } from './prefsFileText';

const changed = (text: string, changes: Record<string, unknown>): string | undefined => withEntries(parseFileText(text), new Map(Object.entries(changes)));

describe('the text of a settings file, changed', () => {
  it('a new one is indented by two spaces', () => {
    expect(withEntries(NEW_TEXT, new Map<string, unknown>([['a', 1], ['b', { c: [] }]]))).toBe('{\n  "a": 1,\n  "b": {\n    "c": []\n  }\n}\n');
  });

  it.each([
    ['tabs', '{\n\t"a": 1\n}', '{\n\t"a": 1,\n\t"b": [\n\t\t2\n\t]\n}\n'],
    ['four spaces', '{\n    "a": 1\n}\n\n', '{\n    "a": 1,\n    "b": [\n        2\n    ]\n}\n'],
    ['carriage returns', '{\r\n  "a": 1\r\n}\r\n', '{\r\n  "a": 1,\r\n  "b": [\r\n    2\r\n  ]\r\n}\r\n'],
    ['one line', '{"z":0,"a":1}', '{"z":0,"a":1,"b":[2]}\n'],
    ['one line with spaces', '{ "z": 0, "a": 1 }', '{ "z": 0, "a": 1, "b": [2] }\n'],
    ['nothing', '{}', '{\n  "b": [\n    2\n  ]\n}\n'],
  ])('is laid out as it was: %s', (_, before, after) => {
    expect(changed(before, { b: [2] })).toBe(after);
  });

  it('what does not change keeps its own text', () => {
    const text = '{\n  "big": 12345678901234567890, "e\\"s{c\\u0061pe}": "a \\"}, b",\n\n  "2": { "x" : [1,\n 2] },\n  "1": 1.0,\n  "gone": [{}]\n}';
    expect(changed(text, { 1: 1, gone: undefined, absent: undefined, 2: 3 })).toBe('{\n  "big": 12345678901234567890, "e\\"s{c\\u0061pe}": "a \\"}, b",\n\n  "2": 3,\n  "1": 1.0\n}\n');
    expect(changed(text, { 1: 1, absent: undefined })).toBeUndefined();
  });

  it('keys are own keys, whatever their name, and the last of two alike counts', () => {
    const text = '{ "__proto__": 1, "a": 1, "a": 2, "constructor": 3 }';
    expect([...parseFileText(text).entries].map(([key, { value }]) => [key, value])).toEqual([['__proto__', 1], ['a', 2], ['constructor', 3]]);
    expect(withEntries(parseFileText(text), new Map([['__proto__', { b: 1 }]]))).toBe('{ "__proto__": {"b":1}, "a": 1, "a": 2, "constructor": 3 }\n');
  });

  it.each(['', '\uFEFF', '[1]', 'null', '1', '{', '{"a":}', '{"a":1}}'])('%j is refused', (text) => {
    expect(() => parseFileText(text)).toThrow();
  });
});

it('keeps whitespace and duplicate entries until the duplicated key is deleted', () => {
  const text = '{"a":1  ,\t"a":2 , "b":3 }';
  expect(changed(text, { b: 4 })).toBe('{"a":1  ,\t"a":2 , "b":4 }\n');
  expect(changed(text, { a: 4 })).toBe('{"a":1  ,\t"a":4 , "b":3 }\n');
  expect(changed(text, { a: undefined })).toBe('{ "b":3 }\n');
});

it('preserves every untouched duplicate with its whitespace', async () => {
  const whitespace = fc.array(fc.constantFrom(' ', '\t', '\r', '\n'), { maxLength: 8 }).map((chars) => chars.join(''));
  await fc.assert(fc.property(whitespace, whitespace, whitespace, fc.jsonValue(), fc.jsonValue(), (lead, between, after, first, last) => {
    const entries = `${lead}"a":${JSON.stringify(first)}${between}, "a":${JSON.stringify(last)}${after}`;
    expect(changed(`{${entries}, "b":0 }`, { b: 1 })).toBe(`{${entries}, "b":1 }\n`);
  }));
});
