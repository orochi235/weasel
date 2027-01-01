import { Prism } from 'prism-react-renderer';
import { describe, expect, it } from 'vitest';
import { installLiteralProperties, markLiteralProperties } from './literalProperties';

installLiteralProperties();

type Stream = Array<string | Prism.Token>;

/** Each name marked as a key, in order, a quoted key led by `S`, and `default` written `KW` where it stayed a keyword. */
function marked(code: string, language: string): string[] {
  const out: string[] = [];
  const visit = (stream: Stream) => {
    for (const part of stream) {
      if (typeof part === 'string') continue;
      if (part.type === 'literal-property') out.push(part.content as string);
      else if (part.type === 'string-property') out.push(`S${part.content as string}`);
      else if (part.type === 'keyword' && part.content === 'default') out.push('KW');
      else if (Array.isArray(part.content)) visit(part.content);
    }
  };
  visit(markLiteralProperties(Prism.tokenize(code, Prism.languages[language]!)));
  return out;
}

const textOf = (stream: Stream): string =>
  stream.map((p) => (typeof p === 'string' ? p : Array.isArray(p.content) ? textOf(p.content) : String(p.content))).join('');

/** What it shows, the source, the keys it marks, and `'ts'` where only TypeScript's grammars read it. */
const CASES: [string, string, string[], 'ts'?][] = [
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
  ["an interface's members", 'interface X {\n  a?: number;\n  readonly b: string;\n  c: { d: number };\n}', ['a', 'b', 'c', 'd']],
  ['a type literal the snippet opens with', '{ a: number; b?: string }', ['a', 'b']],
  ["a class body's fields, and not its method's labels", 'class A {\n  x: number = 1;\n  m(a: { b: number }) { l: for (;;) {} }\n}', ['x', 'b']],
  ["a `case`'s block", 'switch (k) { case 1: { a: 1 } default: {} }', ['KW']],
  ['an object inside a template, and not the template text or a regex', 'const s = `${{ a: 1 }.a} x: ${y}`; const r = /a{2}:b/;', ['a']],
  ['a `catch` with no binding, which opens a block', 'try { run(); } catch { retry: for (;;) { break retry; } }', []],
  ['quoted keys', 'const headers = { "content-type": "text/plain", \'x\': 1 };', ['S"content-type"', "S'x'"]],
  ['quoted members after a semicolon or a line break', 'interface H {\n  a: number; "b-c": number;\n  \'d\': string\n}', ['a', 'S"b-c"', "S'd'"]],
  ['strings in a ternary across lines, which are not keys', 'const v = ok\n  ? "a"\n  : "b";', []],
  ["a ternary in a `case`'s expression", 'switch (n) { case ready ? 1 : 2: { retry: work(); } }', []],
  ["a `default:`'s block", 'switch (mode) { default: { retry: run(); } }', ['KW']],
  ['a `default:` after a clause with no semicolon', 'switch (mode) { case 1: run()\n  default: { retry: run(); } }', ['KW']],
  ['an object key named `case`', "const test = { case: 'empty', expected: 0 };", ['case', 'expected']],
  ['an object key named `class`, then a nested object', 'const o = { class: { a: 1 }, b: 2 };', ['class', 'a', 'b']],
  ["an interface's members on lines of their own, with no separator", 'interface Size {\n  width: number\n  height: number\n}', ['width', 'height']],
  ['class fields after modifiers', 'class Task { private count: number = 0; static total: number = 0; x!: number }', ['count', 'total', 'x'], 'ts'],
  ['a field after a method on the same line', 'class A { m() {} x: number }', ['x']],
  ['a member after an abstract method on the line before', 'abstract class A {\n  abstract m(): void\n  x: number\n}', ['x']],
  ["a method's body after its return annotation", 'class Worker { run(): void { retry: for (;;) { break retry; } } }', [], 'ts'],
  ["a function's body after a named or a generic return type", 'function f(): Foo { a: 1 }\nfunction g(): Map<string, number> { b: 1 }', [], 'ts'],
  ['a return type literal, then the body', 'function f(): { a: number } { l: 1 }', ['a']],
  ['a body on the line after its return annotation', 'function f(): void\n{\n  l: 1\n}', [], 'ts'],
  ["an object method's body after its return annotation", 'const o = { m(): void { l: 1 }, n: 2 };', ['n'], 'ts'],
  ["an arrow's return type literal, and the object it returns", 'const f = (): { a: number } => ({ b: 1 });', ['a', 'b']],
  ['type literals in a conditional type', 'type T = A extends B ? { a: 1 } : { b: 2 };', ['a', 'b'], 'ts'],
  ["a class's static block", 'class A { static { l: 1 } }', []],
  ["a namespace's body", 'namespace N { l: for (;;) {} }', [], 'ts'],
  ["a class whose heritage calls a function", 'class A extends mixin(B) { x = 1; y: number }', ['y']],
  ["a ternary across lines in an object's value", 'const o = { a: ok ?\n  b : c, d: 1 };', ['a', 'd']],
  ['a label after a statement with no semicolon', 'run()\nretry: { a: 1 }', []],
  ['a callback return type before a function body', 'function f(): () => number { retry: for (;;) break retry; return () => 1; }', [], 'ts'],
  ['object keys that are also statement keywords', 'const branches = { else: fallback, do: run };', ['else', 'do']],
  ['a return annotation split across lines', 'function f():\n  Result\n{ retry: for (;;) { break retry; } throw Error(); }', [], 'ts'],
  ['a block after a line break ends a restricted statement', 'function run() { return\n{ retry: work() } } while (x) { break\n{ a: work() } }', []],
  ['a block after a line break follows throw', 'function run() { throw\n{ retry: work() } }', []],
  ['an object in a function type return', 'type Handler = () => () => { value: number }', ['value'], 'ts'],
  ['labels in unbraced control bodies', 'if (ready) retry: { done: work(); } while (x) l: { again: work() }', []],
];

describe('markLiteralProperties', () => {
  for (const language of ['tsx', 'typescript', 'jsx', 'javascript']) {
    // JSX and TypeScript's annotations read only in the languages that have them.
    const ts = language === 'tsx' || language === 'typescript';
    const cases = CASES.filter(([, code, , only]) =>
      (language.endsWith('x') || !code.startsWith('<')) && (ts || (only !== 'ts' && !/: (number|string)\b|\?:/.test(code))));
    it.each(cases)(`${language}: %s`, (_what, code, keys, _only) => {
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
