import { describe, expect, it } from 'vitest';
import { declarableValue } from './declarationValue';

describe('declarableValue', () => {
  it.each([
    ['a closed comment between tokens', 'Oswald, /* fallback */ sans-serif'],
    ['an unquoted data URL holding a semicolon', 'url(data:image/png;base64,iVBORw0KGgo=)'],
    ['an unquoted url with an escaped paren and trailing space', 'url(a\\)b.png )'],
    ['an unquoted url holding a comment opener', 'url(a/*b.png)'],
    ['a quoted url, as a function', 'url( "a;b.png" )'],
    ['a semicolon inside a balanced block', 'f(a; b) [c; d] {e; f}'],
    ['a string continued over an escaped CRLF', '"line one\\\r\nline two"'],
    ['a string continued over an escaped CR', "'a\\\rb'"],
    ['a string continued over an escaped FF', "'a\\\fb'"],
    ['quoted closers and comment openers', "var(--a, [x] f(')') '/*')"],
    ['a backslash before a line break, outside a string', 'a \\\nb'],
    ['a function whose name ends in url', 'myurl(a"b")'],
    ['a url whose name is escaped, as CSS reads it', '\\75rl(a/*)'],
  ])('keeps %s', (_, value) => {
    expect(declarableValue(value)).toBe(true);
  });

  it.each([
    ['a top-level semicolon', 'serif; } * { color: red'],
    ['an unclosed comment', 'serif /*'],
    ['an unclosed comment holding a closer', 'f(/* ) */'],
    ['a string broken by a newline', "'a\n;}"],
    ['a string broken by a bare CR', "'a\r'"],
    ['a string broken by CRLF', "'a\r\n'"],
    ['an unclosed string', "'open"],
    ['a trailing backslash', 'serif \\'],
    ['a trailing backslash in a string', "'a\\"],
    ['an unclosed bracket', 'f(['],
    ['an unclosed brace', 'a { b'],
    ['a stray closer', 'serif)'],
    ['crossed brackets', 'f([)]'],
    ['a stray brace', 'a }'],
    ['an unclosed url', 'url(a.woff'],
    ['a url holding a quote', 'url(a"b)'],
    ['a url holding a paren', 'url(a(b)'],
    ['a url with inner whitespace', 'url(a b)'],
    ['a url with a bad escape', 'url(a\\\n)'],
    ['a url-like hash before a comment opener', '#url(/*)'],
  ])('refuses %s', (_, value) => {
    expect(declarableValue(value)).toBe(false);
  });
});
