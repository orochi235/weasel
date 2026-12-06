import { describe, expect, it } from 'vitest';
import { parseFile } from './ast.ts';
import { bindingsOf } from './topLevel.ts';

describe('bindingsOf', () => {
  it("reads a top-level `let` a function reassigns as reassigned, past a nested static block's own `var`", () => {
    const program = parseFile('let x = 1;\nfunction f() { class C { static { var x; } } x = 2; }\n', 'x.ts');
    expect(bindingsOf(program).get('x')?.type).toBe('VariableDeclarator');
  });

  it.each([
    ['a nested `var` with a value', "var meta = { title: 'A' };\nif (flag) { var meta = { title: 'B' }; }\n"],
    ['a `for…of` head declaring it again', "var meta = { title: 'A' };\nfor (var meta of list) {}\n"],
    ['an assignment through a cast', "let meta = { title: 'A' };\n(meta as any) = { title: 'B' };\n"],
    ['an assignment through a non-null assertion', "let meta = { title: 'A' };\nmeta! = { title: 'B' };\n"],
    ['a destructuring assignment through a non-null assertion', "let meta = { title: 'A' };\n[meta!] = list;\n"],
  ])('reads a top-level binding as reassigned by %s', (_, code) => {
    expect(bindingsOf(parseFile(code, 'x.ts')).get('meta')?.type).toBe('VariableDeclarator');
  });

  it.each([
    ["a default parameter, past the body's own `var`", "let title = 'Old';\nfunction init(x = (title = 'New')) { var title; }\n"],
    ["a computed method name, past the method's own parameter", "let title = 'Old';\nconst obj = { [(title = 'New')](title) {} };\n"],
    ["a computed class method name, past the method's own parameter", "let title = 'Old';\nclass C { [(title = 'New')](title) {} }\n"],
    ["a switch's discriminant, past a case's own `let`", "let title = 'Old';\nswitch (title = 'New') { default: let title; }\n"],
  ])('reads a top-level binding as reassigned in %s', (_, code) => {
    expect(bindingsOf(parseFile(code, 'x.ts')).get('title')?.type).toBe('VariableDeclarator');
  });

  it('reads a top-level `var` declared again without a value, or inside a function, as its first value', () => {
    const program = parseFile("var meta = { title: 'A' };\nif (flag) { var meta; }\nfunction f() { var meta = 1; }\n", 'x.ts');
    expect(bindingsOf(program).get('meta')?.type).toBe('ObjectExpression');
  });

  it('reads a top-level `var` declared again without a value at the top level as its first value', () => {
    expect(bindingsOf(parseFile("var title = 'Workshop';\nvar title;\nexport default { title };\n", 'x.js')).get('title')?.type).toBe(
      'StringLiteral',
    );
  });
});
