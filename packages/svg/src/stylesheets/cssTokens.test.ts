import { describe, expect, it } from 'vitest';
import { tokenAt } from './cssTokens';

describe('a CSS string token', () => {
  it('drops a backslash that ends the input inside the string, as CSS does', () => {
    expect(tokenAt('"foo\\', 0)).toMatchObject({ kind: 'string', value: 'foo', end: 5 });
    expect(tokenAt("'foo\\", 0)).toMatchObject({ kind: 'string', value: 'foo' });
  });

  it('keeps an escaped backslash and an escape that ends the input', () => {
    expect(tokenAt('"foo\\\\', 0)).toMatchObject({ kind: 'string', value: 'foo\\' });
    expect(tokenAt('"foo\\41', 0)).toMatchObject({ kind: 'string', value: 'fooA' });
    expect(tokenAt('"foo\\"', 0)).toMatchObject({ kind: 'string', value: 'foo"' });
  });

  it('reads a closed string as before', () => {
    expect(tokenAt('"a\\"b" x', 0)).toMatchObject({ kind: 'string', value: 'a"b', end: 6 });
  });
});
