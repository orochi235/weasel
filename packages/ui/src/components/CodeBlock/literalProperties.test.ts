import { Prism } from 'prism-react-renderer';
import { describe, expect, it } from 'vitest';
import { installLiteralProperties, markLiteralProperties } from './literalProperties';

installLiteralProperties();

type Stream = Array<string | Prism.Token>;

/** Each name marked as a key, in order, and `default` written `KW` where it stayed a keyword. */
function marked(code: string, language: string): string[] {
  const out: string[] = [];
  const visit = (stream: Stream) => {
    for (const part of stream) {
      if (typeof part === 'string') continue;
      if (part.type === 'literal-property') out.push(part.content as string);
      else if (part.type === 'keyword' && part.content === 'default') out.push('KW');
      else if (Array.isArray(part.content)) visit(part.content);
    }
  };
  visit(markLiteralProperties(Prism.tokenize(code, Prism.languages[language]!)));
  return out;
}

const textOf = (stream: Stream): string =>
  stream.map((p) => (typeof p === 'string' ? p : Array.isArray(p.content) ? textOf(p.content) : String(p.content))).join('');

const CASES: [string, string, string[]][] = [
  ['an object key named like a keyword', "const leaf = { kind: 'number', default: 8 };", ['kind', 'default']],
  ["a switch's `default:`, and a `default` key on its own line", 'switch (x) {\n  default:\n    return { a: 1,\n      default: 2 };\n}', ['KW', 'a', 'default']],
  ['parameters on one line', 'function move(x: number, y: number) {}', []],
  ['parameters on several lines', 'function move(\n  x: number,\n  y: number,\n) {}', []],
  ['a label before a block', 'retry: { if (!ready) break retry; run(); }', []],
  ['a label before a loop', 'outer: for (const a of b) { continue outer; }', []],
  ['a comment before the first key', '{\n  // comment\n  default: true\n}', ['default']],
  ['comments between keys', 'const o = {\n  a: 1, /* c */ b: 2,\n  // x\n  c: 3 };', ['a', 'b', 'c']],
  ['nested objects', 'const o = { a: { b: { c: 1 } }, d: [{ e: 2 }] };', ['a', 'b', 'c', 'd', 'e']],
  ['a ternary', 'const v = ok ? { a: 1 } : b ? c : { d: 2 };', ['a', 'd']],
  ['an arrow returning an object', 'const f = () => ({ a: 1 });', ['a']],
  ["an arrow's block, whose name before a colon is a label", 'const f = () => { a: 1 };', []],
  ['a JSX style object', '<div style={{ a: 1 }}>{ok ? b : c}</div>', ['a']],
  ["an interface's members", 'interface X {\n  a?: number;\n  readonly b: string;\n  c: { d: number };\n}', ['a', 'c', 'd']],
  ['a type literal the snippet opens with', '{ a: number; b?: string }', ['a', 'b']],
  ["a class body's fields, and not its method's labels", 'class A {\n  x: number = 1;\n  m(a: { b: number }) { l: for (;;) {} }\n}', ['x', 'b']],
  ["a `case`'s block", 'switch (k) { case 1: { a: 1 } default: {} }', ['KW']],
  ['an object inside a template, and not the template text or a regex', 'const s = `${{ a: 1 }.a} x: ${y}`; const r = /a{2}:b/;', ['a']],
];

describe('markLiteralProperties', () => {
  for (const language of ['tsx', 'typescript', 'jsx', 'javascript']) {
    // JSX and TypeScript's annotations read only in the languages that have them.
    const cases = CASES.filter(([, code]) =>
      (language.endsWith('x') || !code.startsWith('<')) && (language === 'tsx' || language === 'typescript' || !/: (number|string)\b|\?:/.test(code)));
    it.each(cases)(`${language}: %s`, (_what, code, keys) => {
      expect(marked(code, language)).toEqual(keys);
    });
  }

  it('keeps the source text exactly', () => {
    for (const [, code] of CASES) expect(textOf(markLiteralProperties(Prism.tokenize(code, Prism.languages.tsx!)))).toBe(code);
  });

  it('leaves a name that a grammar already colors otherwise alone', () => {
    expect(marked('const o = { run: () => 1, FOO: 2 };', 'tsx')).toEqual([]);
  });
});
