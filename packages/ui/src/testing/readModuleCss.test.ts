import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readModuleCss } from './readModuleCss';

function sheets(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'readModuleCss-'));
  mkdirSync(join(root, 'shared'));
  mkdirSync(join(root, 'mod'));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(root, name), text);
  return root;
}

describe('readModuleCss', () => {
  it('inlines every relative import form', () => {
    const root = sheets({
      'mod/a.css': '.a{}',
      'mod/b.css': '.b{}',
      'mod/c.css': '.c{}',
      'shared/d.css': '.d{}',
      'mod/main.css': `@import './a.css';\n@import "./b.css";\n@import url(./c.css);\n@import url('../shared/d.css');\n.main{}`,
    });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe('.a{}.b{}.c{}.d{}.main{}');
  });

  it('wraps a conditioned import in its layer, supports, and media', () => {
    const root = sheets({
      'mod/a.css': '.a{}',
      'mod/main.css': `@import './a.css' layer(base) supports(display: grid) screen and (min-width: 1px);`,
    });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe(
      '@media screen and (min-width: 1px) {\n@supports (display: grid) {\n@layer base {\n.a{}\n}\n}\n}\n',
    );
  });

  it('wraps a supports condition holding nested functions as supports, not media', () => {
    const root = sheets({
      'mod/a.css': '.a{}',
      'mod/main.css': `@import './a.css' supports(selector(:has(a)));`,
    });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe('@supports (selector(:has(a))) {\n.a{}\n}\n');
  });

  it('inlines a sheet two imports share once, as the bundler does, unless its conditions differ', () => {
    const root = sheets({
      'shared/d.css': '.d{}',
      'mod/b.css': `@import '../shared/d.css';\n.b{}`,
      'mod/c.css': `@import '../shared/d.css';\n.c{}`,
      'mod/e.css': `@import '../shared/d.css' print;\n.e{}`,
      'mod/main.css': `@import './b.css';\n@import './c.css';\n@import './e.css';\n`,
    });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe('.d{}.b{}.c{}@media print {\n.d{}\n}\n.e{}');
  });

  it('leaves a commented-out import and a package import alone', () => {
    const root = sheets({ 'mod/main.css': `/* @import './gone.css'; */\n@import 'pkg/x.css';\n` });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe(`/* @import './gone.css'; */\n@import 'pkg/x.css';\n`);
  });

  it('reads an import past comments, in any case, and with spaces inside url()', () => {
    const root = sheets({
      'mod/a.css': '.a{}',
      'mod/main.css': `@IMPORT './a.css';\n@import /* shared */ url( ./a.css ) print;\n@import './a.css' /* why */ screen;\n@import "./a.css" /* bare */;`,
    });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe('.a{}@media print {\n.a{}\n}\n@media screen {\n.a{}\n}\n');
  });

  it('leaves an import written in a string alone, and keeps quoted text in a condition whole', () => {
    const root = sheets({
      'mod/a.css': '.a{}',
      'mod/main.css': `.q::before { content: "@import './gone.css';"; }\n@import './a.css' supports(selector([data-kind="a;b)"]));`,
    });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe(
      `.q::before { content: "@import './gone.css';"; }\n@supports (selector([data-kind="a;b)"])) {\n.a{}\n}\n`,
    );
  });

  it('inlines a sheet once whether imported directly or through another, and anew in each anonymous layer', () => {
    const root = sheets({
      'shared/d.css': '.d{}',
      'mod/b.css': `@import '../shared/d.css';\n.b{}`,
      'mod/o.css': '.o{}',
      'mod/main.css': `@import '../shared/d.css';\n@import './b.css';\n@import '../shared/d.css' layer;\n@import './o.css' layer;\n@import '../shared/d.css' layer;\n`,
    });
    expect(readModuleCss(join(root, 'mod/main.css'))).toBe('.d{}.b{}@layer {\n.d{}\n}\n@layer {\n.o{}\n}\n@layer {\n.d{}\n}\n');
  });

  it('throws on sheets that import each other', () => {
    const root = sheets({ 'mod/a.css': `@import './b.css';`, 'mod/b.css': `@import './a.css';` });
    expect(() => readModuleCss(join(root, 'mod/a.css'))).toThrow(/imports itself/);
  });

  it('throws on a cycle reached from a relative entry path', () => {
    const root = sheets({ 'mod/a.css': `@import './b.css';`, 'mod/b.css': `@import './a.css';` });
    const entry = relative(process.cwd(), join(root, 'mod/a.css'));
    expect(() => readModuleCss(entry)).toThrow(/imports itself/);
  });
});

it('rebases relative assets from a nested import and preserves literal CSS', () => {
  const root = sheets({
    'mod/main.css': "@import './first.css';",
    'mod/first.css': "@import '../shared/icons.css'",
    'shared/icons.css': '.a { background: url("./icons/check.svg#mark"), url(other.svg), url(#local), url(/static.svg), url(data:test); content: "url(stays.svg)"; }',
  });
  expect(readModuleCss(join(root, 'mod/main.css'))).toBe(
    '.a { background: url("../shared/icons/check.svg#mark"), url(../shared/other.svg), url(#local), url(/static.svg), url(data:test); content: "url(stays.svg)"; }',
  );
});
