import { describe, expect, it } from 'vitest';
import { collectIconRefs } from './collect';
import { parseModule } from './parse';
import { rewriteIconCalls } from './rewrite';

const ns = (spec: string) => (spec.endsWith('icons.gen') ? 'core' : undefined);

describe('rewriteIconCalls', () => {
  it('qualifies and annotates a bare name imported from icons.gen', () => {
    const src = `import { icon } from '../icons.gen';\nexport const a = { icon: icon('undo') };\n`;
    expect(rewriteIconCalls(src, 'a.ts', ns)!.code).toContain(`icon: /* @icon */ 'core:undo'`);
  });

  it('keeps a qualified name as written', () => {
    const src = `import { icon } from './icons.gen';\nconst b = icon("ui:close");\n`;
    expect(rewriteIconCalls(src, 'b.ts', ns)!.code).toContain(`/* @icon */ 'ui:close'`);
  });

  it('follows an alias of the import', () => {
    const src = `import { icon as glyph } from './icons.gen';\nconst c = glyph('redo');\n`;
    expect(rewriteIconCalls(src, 'c.ts', ns)!.code).toContain(`/* @icon */ 'core:redo'`);
  });

  it('leaves a module that imports no icons.gen alone', () => {
    expect(rewriteIconCalls(`const icon = (s) => s; icon('x');`, 'd.ts', ns)).toBeNull();
  });

  it('leaves a dynamic call as a call, and counts it', () => {
    const src = `import { icon } from './icons.gen';\nconst e = icon(name);\n`;
    const out = rewriteIconCalls(src, 'e.ts', ns)!;
    expect(out.code).toContain('icon(name)');
    expect(out.dynamic).toBe(1);
  });

  it('does not touch a method or a longer name that ends in the local', () => {
    const src = `import { icon } from './icons.gen';\nx.icon('a'); myicon('b'); icon('c');\n`;
    const code = rewriteIconCalls(src, 'f.ts', ns)!.code;
    expect(code).toContain(`x.icon('a')`);
    expect(code).toContain(`myicon('b')`);
    expect(code).toContain(`/* @icon */ 'core:c'`);
  });

  it('rewrites a name or a namespace holding a quote or a backslash, as the runtime takes it', () => {
    const src = `import { icon } from './icons.gen';\nconst a = icon("o'clock"), b = icon('a\\\\b'), c = icon('a b');\n`;
    const out = rewriteIconCalls(src, 'h.ts', () => "it's")!;
    expect(collectIconRefs(out.code, 'h.ts')).toEqual(["it's:o'clock", "it's:a\\b"]);
    expect(out.dynamic).toBe(1);
  });

  it('maps the rewritten call back to its source line', () => {
    const src = `import { icon } from './icons.gen';\nconst g = icon('undo');\n`;
    const { map } = rewriteIconCalls(src, 'g.ts', ns)!;
    expect(map.sources).toEqual(['g.ts']);
    expect(map.mappings).not.toBe('');
  });
});

describe('rewriteIconCalls on imports it cannot follow', () => {
  const warned = (src: string) => {
    const warnings: string[] = [];
    rewriteIconCalls(src, 'w.ts', ns, (m) => warnings.push(m));
    return warnings.join('\n');
  };

  it('warns on a namespace import', () => {
    expect(warned(`import * as g from './icons.gen';\ng.icon('x');\n`)).toMatch(/w\.ts.*namespace import/);
  });

  it('warns on a default import', () => {
    expect(warned(`import g from './icons.gen';\ng('x');\n`)).toMatch(/w\.ts.*default import/);
  });

  it('warns on a dynamic import, at any depth', () => {
    expect(warned(`const { icon } = await import('./icons.gen');\nicon('undo');\n`)).toMatch(/w\.ts.*dynamic import/);
    expect(warned(`async function f() { return (await import(\`./icons.gen\`)).icon('x'); }\n`)).toMatch(/w\.ts.*dynamic import/);
    expect(warned(`const m = import('./other');\n// icons.gen\n`)).toBe('');
  });

  it('warns on a require, at any depth', () => {
    expect(warned(`const { icon } = require('./icons.gen');\nicon('undo');\n`)).toMatch(/w\.ts.*require/);
    expect(warned(`function f() { return require(\`./icons.gen\`).icon('x'); }\n`)).toMatch(/w\.ts.*require/);
  });

  it('says nothing of a require that is shadowed or a call to another function', () => {
    expect(warned(`function f(require) { return require('./icons.gen'); }\n`)).toBe('');
    expect(warned(`load('./icons.gen');\n`)).toBe('');
    for (const own of [
      `const require = (s: string) => s;`,
      `function require(s: string) { return s; }`,
      `export default function require(s: string) { return s; }`,
      `if (x) { var require = load; }`,
      `import { load as require } from './load';`,
    ]) {
      expect(warned(`${own}\nrequire('./icons.gen');\n`), own).toBe('');
    }
  });

  it('warns on a require that is the CommonJS loader under a binding of its own, or an ambient declaration', () => {
    for (const loader of [
      `import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);`,
      `import { createRequire as make } from 'module';\nvar require = make(import.meta.url);`,
      `import module from 'node:module';\nconst require = module.createRequire(import.meta.url) as NodeRequire;`,
      `declare const require: (id: string) => unknown;`,
      `declare function require(id: string): unknown;`,
      `import type { require } from './types';`,
    ]) {
      expect(warned(`${loader}\nrequire('./icons.gen');\n`), loader).toMatch(/w\.ts.*require/);
    }
    const nested = `import { createRequire } from 'node:module';\nfunction f() { const require = createRequire(import.meta.url); return require('./icons.gen'); }\n`;
    expect(warned(nested)).toMatch(/w\.ts.*require/);
  });

  it('follows renamed loaders to the Node module binding that creates them', () => {
    for (const setup of [
      `import { createRequire as make } from 'node:module'; const load = make(import.meta.url);`,
      `import * as node from 'module'; const alias = node; const { createRequire: make } = alias; const load = make(import.meta.url);`,
      `import module from 'node:module'; const make = module['createRequire']; const alias = make; const load = alias(import.meta.url);`,
    ]) expect(warned(`${setup} load('./icons.gen.cjs');`), setup).toMatch(/w\.ts.*require/);

    for (const source of [
      `const require = assets.createRequire(); require('./icons.gen');`,
      `function createRequire() { return assets.load; } const require = createRequire(); require('./icons.gen');`,
      `import { createRequire } from 'node:module'; function f(createRequire) { const require = createRequire(); require('./icons.gen'); }`,
      `import * as node from 'module'; function f(node) { const { createRequire } = node; const require = createRequire(); require('./icons.gen'); }`,
      `import { createRequire } from 'node:module'; const load = createRequire(import.meta.url); function f(load) { load('./icons.gen'); }`,
      `import { type createRequire } from 'node:module'; const require = createRequire(); require('./icons.gen');`,
    ]) expect(warned(source), source).toBe('');

    const merged = `
      import { createRequire } from 'node:module';
      namespace N { const make = createRequire; export const require = make(import.meta.url); }
      namespace N { require('./icons.gen.cjs'); }
    `;
    expect(warned(merged)).toMatch(/w\.ts.*require/);

    const alias = `
      import { createRequire } from 'node:module';
      const make = createRequire;
      function f(createRequire) { const load = make(import.meta.url); load('./icons.gen'); }
    `;
    expect(warned(alias)).toMatch(/w\.ts.*require/);
  });

  it('lets a Node loader shadow an imported icon helper', () => {
    const source = `
      import { icon } from './icons.gen';
      import { createRequire } from 'node:module';
      function f() {
        const icon = createRequire(import.meta.url);
        return icon('node:fs');
      }
      export const undo = icon('undo');
    `;
    const code = rewriteIconCalls(source, 'loader.ts', ns)!.code;
    expect(code).toContain("return icon('node:fs')");
    expect(collectIconRefs(code, 'loader.ts')).toEqual(['core:undo']);
  });

  it('warns on a re-export of icon, from the module or through a local', () => {
    expect(warned(`export { icon } from './icons.gen';\n`)).toMatch(/w\.ts.*re-export/);
    expect(warned(`export * from './icons.gen';\n`)).toMatch(/w\.ts.*re-export/);
    expect(warned(`import { icon } from './icons.gen';\nexport { icon as glyph };\n`)).toMatch(/w\.ts.*re-export/);
  });

  it('warns on an icon imported from an icons.gen it cannot find', () => {
    const lost = (spec: string) => (spec.endsWith('icons.gen') ? undefined : 'core');
    const warnings: string[] = [];
    const out = rewriteIconCalls(`import { icon } from '@app/icons.gen';\nicon('x');\n`, 'w.ts', lost, (m) => warnings.push(m));
    expect(out).toBeNull();
    expect(warnings.join('\n')).toMatch(/w\.ts.*@app\/icons\.gen/);
  });

  it('warns on every form that takes icon out of reach, whether or not the namespace was found', () => {
    const none = () => undefined;
    const lost = (src: string) => {
      const warnings: string[] = [];
      expect(rewriteIconCalls(src, 'w.ts', none, (m) => warnings.push(m))).toBeNull();
      return warnings.join('\n');
    };
    expect(lost(`import * as g from '@pkg/icons.gen';\ng.icon('x');\n`)).toMatch(/w\.ts.*namespace import/);
    expect(lost(`import g from '@pkg/icons.gen';\ng('x');\n`)).toMatch(/w\.ts.*default import/);
    expect(lost(`export { icon } from '@pkg/icons.gen';\n`)).toMatch(/w\.ts.*re-export/);
    expect(lost(`export * from '@pkg/icons.gen';\n`)).toMatch(/w\.ts.*re-export/);
    expect(lost(`const { icon } = await import('@pkg/icons.gen');\n`)).toMatch(/w\.ts.*dynamic import/);
    expect(lost(`const { icon } = require('@pkg/icons.gen');\n`)).toMatch(/w\.ts.*require/);
    expect(lost(`export { ICON_GROUPS } from '@pkg/icons.gen';\n`)).toBe('');
  });

  it('warns on an import-equals require of an icons.gen, exported or not, but not a type-only one', () => {
    expect(warned(`import gen = require('./icons.gen');\ngen.icon('close');\n`)).toMatch(/w\.ts.*require/);
    expect(warned(`export import gen = require('./icons.gen');\n`)).toMatch(/w\.ts.*require/);
    expect(warned(`import type gen = require('./icons.gen');\nlet g: typeof gen;\n`)).toBe('');
    expect(warned(`import other = require('./other');\n// icons.gen\n`)).toBe('');
  });

  it('reads only a specifier whose last segment is icons.gen as an icons.gen module', () => {
    const src = (spec: string) => `import { icon } from '${spec}';\nicon('x');\n`;
    for (const spec of ['./menu-icons.gen', './menu-icons.gen.ts', '@app/my-icons.gen', './xicons.gen.js']) {
      expect(rewriteIconCalls(src(spec), 'w.ts', () => 'core', () => {}), spec).toBeNull();
    }
    for (const spec of ['./icons.gen', '../pkg/src/icons.gen.js', '#icons.gen', '~icons.gen', '#gen/icons.gen', 'icons.gen']) {
      expect(rewriteIconCalls(src(spec), 'w.ts', () => 'core')?.code, spec).toContain(`'core:x'`);
    }
  });

  it('says nothing of a namespace member named icon in a qualified name, but warns on icon as its root', () => {
    expect(warned(`import { icon } from './icons.gen';\nimport Glyph = Shapes.icon;\nlet t: Shapes.icon;\nicon('x');\n`)).toBe('');
    expect(warned(`import { icon } from './icons.gen';\nimport Glyph = icon.x;\nicon('x');\n`)).toMatch(/used other than as a direct call in 1 place/);
  });

  it('warns on icon used other than as a direct call', () => {
    for (const use of [`['undo'].map(icon);`, `const f = icon;\nf('undo');`, 'icon`undo`;', `const o = { icon };`, `call(icon as never);`]) {
      expect(warned(`import { icon } from './icons.gen';\n${use}\n`)).toMatch(/w\.ts.*used other than as a direct call/);
    }
  });

  it('says nothing of icon as a property name, a label, a type or a shadowing local', () => {
    const src = [
      `import { icon } from './icons.gen';`,
      `x.icon; ({ icon: 1 }); class K { icon = 1; icon2() {} }`,
      `icon: for (;;) break icon;`,
      `type T = typeof icon; let v: typeof icon;`,
      `function f(icon) { return icon; }`,
      `icon('x');`,
    ].join('\n');
    expect(warned(src)).toBe('');
  });

  it('says nothing of icon in a type position outside an annotation, an enum member or a bodiless signature', () => {
    const src = [
      `import { icon } from './icons.gen';`,
      `const a = y as typeof icon, b = y satisfies typeof icon, c = <typeof icon>y;`,
      `class A implements icon { [icon: string]: unknown; m(icon: string): void; m(icon: string) {} }`,
      `abstract class B { abstract m(icon: string): void; }`,
      `enum E { icon }`,
      `function g(icon: string): void;`,
      `function g(icon: string) {}`,
      `declare function h(icon: string): void;`,
      `icon('x');`,
    ].join('\n');
    expect(warned(src)).toBe('');
  });

  it('leaves a call to a local that import-equals binds in a namespace', () => {
    const src = `import { icon } from './icons.gen';\nnamespace N { import icon = O.fn; icon('x'); }\nicon('y');\n`;
    const code = rewriteIconCalls(src, 'q.ts', ns)!.code;
    expect(code).toContain(`icon('x')`);
    expect(code).toContain(`/* @icon */ 'core:y'`);
  });

  it('warns on icon named as a JSX element, but not on an intrinsic element or attribute of that name', () => {
    const jsx = (body: string) => {
      const warnings: string[] = [];
      rewriteIconCalls(`import { icon as Icon } from './icons.gen';\n${body}\n`, 'j.tsx', ns, (m) => warnings.push(m));
      return warnings.join('\n');
    };
    expect(jsx(`const a = <Icon name="x" />;`)).toMatch(/used other than as a direct call in 1 place/);
    expect(jsx(`const a = <Icon.Part></Icon.Part>;`)).toMatch(/used other than as a direct call in 1 place/);
    expect(jsx(`const a = <icon Icon="x" />;`)).toBe('');
  });

  it('rewrites a call through a non-null assertion or parentheses', () => {
    const src = `import { icon } from './icons.gen';\nconst a = icon!('bang'), b = (icon)('paren');\n`;
    expect(collectIconRefs(rewriteIconCalls(src, 'n.ts', ns)!.code, 'n.ts').sort()).toEqual(['core:bang', 'core:paren']);
  });

  it('rewrites a call through any type-only wrapper around its callee or its argument', () => {
    const wrap = (e: string) => [`(${e})`, `${e}!`, `(${e} as any)`, `(${e} satisfies any)`, `(<any>${e})`, `(${e}<'x'>)`];
    for (const call of [...wrap('icon').map((c) => `${c}('x')`), ...wrap(`'x'`).slice(0, 5).map((a) => `icon(${a})`), `icon('x' as const)`]) {
      expect(collectIconRefs(rewriteIconCalls(`import { icon } from './icons.gen';\nconst a = ${call};\n`, 'n.ts', ns)!.code, 'n.ts'), call).toEqual(['core:x']);
    }
  });

  it('leaves a call that is a whole statement an expression, not a directive or part of the line before it', () => {
    const out = (body: string) => rewriteIconCalls(`import { icon } from './icons.gen';\n${body}\n`, 'd.ts', ns)!.code;
    expect(out(`function f() { icon('undo'); 'use strict'; return this; }`)).toContain(`{ void /* @icon */ 'core:undo'; 'use strict';`);
    expect(out(`function f(a = 1) { icon?.('use'); 'use strict'; }`)).toContain(`{ void /* @icon */ 'core:use';`);
    expect(out(`foo\nicon('undo')`)).toContain(`foo\nvoid /* @icon */ 'core:undo'`);
    expect(out(`icon('undo') + 1;`)).toContain(`\n/* @icon */ 'core:undo' + 1;`);
  });

  it('says nothing about a type-only re-export', () => {
    expect(warned(`export type { CoreIconName } from './icons.gen';\n`)).toBe('');
  });

  it('says nothing about a type-only re-export of the imported icon', () => {
    expect(warned(`import { icon } from './icons.gen';\nexport { type icon };\nicon('x');\n`)).toBe('');
  });
});

describe('rewriteIconCalls in comments and strings', () => {
  const src = [
    `import { icon } from './icons.gen';`,
    `/** @example icon('inBlock') */`,
    `// icon('inLine')`,
    `const a = "icon('inDouble')";`,
    `const b = 'icon("inSingle")';`,
    'const c = `icon(\'inTemplate\') ${icon(\'inExpr\')} ${ { k: icon(\'inBraces\') }.k }`;',
    `const r = /'/;`,
    `const d = icon('real');`,
  ].join('\n');

  it('rewrites only real calls, including those in a template expression', () => {
    const code = rewriteIconCalls(src, 'h.ts', ns)!.code;
    for (const kept of [`/** @example icon('inBlock') */`, `// icon('inLine')`, `"icon('inDouble')"`, `'icon("inSingle")'`, "`icon('inTemplate') "]) {
      expect(code).toContain(kept);
    }
    expect(collectIconRefs(code, 'h.ts').sort()).toEqual(['core:inBraces', 'core:inExpr', 'core:real']);
  });
});

describe('rewriteIconCalls on syntax a hand lexer misreads', () => {
  const refs = (src: string, id: string) => collectIconRefs(rewriteIconCalls(src, id, ns)!.code, id).sort();
  const head = `import { icon } from './icons.gen';\n`;

  it('rewrites calls on either side of a JSX closing tag', () => {
    const src = `${head}export const L = () => <ul><li>{icon('a')}</li><li>{icon('b')}</li></ul>;\n`;
    expect(refs(src, 'l.tsx')).toEqual(['core:a', 'core:b']);
  });

  it('reads JSX left in a .js source or a compiled component', () => {
    const src = `${head}export const P = () => <p>{icon('x')}</p>;\n`;
    for (const id of ['p.js', 'p.vue']) expect(refs(src, id)).toEqual(['core:x']);
  });

  it('rewrites a call after an apostrophe in JSX text', () => {
    const src = `${head}export const P = () => <p>Don't {icon('x')}</p>;\n`;
    expect(refs(src, 'p.tsx')).toEqual(['core:x']);
  });

  it('rewrites a call after a division that follows an increment', () => {
    const src = `${head}let i = 0;\nconst h = i++ / 2, k = icon('afterDivide'), z = h / 3;\n`;
    expect(refs(src, 'q.ts')).toEqual(['core:afterDivide']);
  });

  it('keeps a rewrite right after a slash from forming a line comment', () => {
    const src = `import { icon } from './icons.gen';\nconst r = n/icon('x'); g();\n`;
    expect(rewriteIconCalls(src, 'r.ts', ns)!.code).toContain(`n/ /* @icon */ 'core:x'; g();`);
  });

  it('rewrites a call passed to a function with a type argument', () => {
    const src = `${head}declare function f<T>(x: unknown): void;\ntype T = 1;\nf<T>(icon('generic'));\n`;
    expect(refs(src, 'r.ts')).toEqual(['core:generic']);
  });

  it('places the rewrite correctly after non-ASCII text', () => {
    const src = `${head}const s = 'é — ✓';\nconst u = icon('u');\n`;
    expect(rewriteIconCalls(src, 's.ts', ns)!.code).toContain(`const u = /* @icon */ 'core:u';`);
  });

  it('leaves a module that does not parse alone, and says so', () => {
    const warnings: string[] = [];
    expect(rewriteIconCalls(`${head}const = icon('x');\n`, 'bad.ts', ns, (m) => warnings.push(m))).toBeNull();
    expect(warnings.join()).toMatch(/bad\.ts/);
  });
});

describe('rewriteIconCalls on a local that shadows the import', () => {
  const refs = (src: string, id = 'sh.ts') => collectIconRefs(rewriteIconCalls(src, id, ns)!.code, id).sort();
  const head = `import { icon } from './icons.gen';\n`;
  const kept = (src: string, call: string) => expect(rewriteIconCalls(src, 'sh.ts', ns)!.code).toContain(call);

  it('leaves a call through a parameter, and rewrites the import outside it', () => {
    const src = `${head}function f(icon) { return icon('param'); }\nconst g = (icon) => icon('arrow');\nicon('outside');\n`;
    expect(refs(src)).toEqual(['core:outside']);
    kept(src, `icon('param')`);
    kept(src, `icon('arrow')`);
  });

  it('leaves a call through a local const or function, hoisted or not', () => {
    const src = [
      head,
      `function f() { const icon = (s) => s; return icon('const'); }`,
      `function g() { return icon('hoisted'); function icon(s) { return s; } }`,
      `function h() { if (x) { var icon = id; } return icon('var'); }`,
      `icon('outside');`,
    ].join('\n');
    expect(refs(src)).toEqual(['core:outside']);
  });

  it('leaves a call in a nested function that closes over the shadowing name', () => {
    const src = `${head}function f(icon) { return () => function () { return icon('nested'); }; }\nicon('outside');\n`;
    expect(refs(src)).toEqual(['core:outside']);
  });

  it('leaves a call only inside the block that shadows the name', () => {
    const src = [
      head,
      `{ const icon = id; icon('block'); }`,
      `if (x) { let icon = id; icon('if'); } else { icon('else'); }`,
      `for (const icon of list) icon('forOf');`,
      `try { } catch (icon) { icon('catch'); }`,
      `switch (x) { case 1: let icon = id; icon('case'); }`,
      `icon('outside');`,
    ].join('\n');
    expect(refs(src)).toEqual(['core:else', 'core:outside']);
  });

  it('leaves a call through a destructured binding', () => {
    const src = [
      head,
      `const a = ({ icon }) => icon('object');`,
      `const b = ([icon]) => icon('array');`,
      `const c = ({ k: [, { icon = id }] }) => icon('deep');`,
      `const d = (...icon) => icon('rest');`,
      `function e() { const { k: icon } = o; return icon('renamed'); }`,
      `icon('outside');`,
    ].join('\n');
    expect(refs(src)).toEqual(['core:outside']);
  });

  it('rewrites a default parameter, which the body cannot shadow', () => {
    const src = `${head}function f(a = icon('default')) { var icon; return a; }\n`;
    expect(refs(src)).toEqual(['core:default']);
  });

  it('leaves a call through a var in a class static block', () => {
    const src = `${head}class K { static { var icon = String; K.v = icon('static'); } }\nicon('outside');\n`;
    expect(refs(src)).toEqual(['core:outside']);
  });

  it('leaves a call through a declaration in a namespace body', () => {
    const src = [
      head,
      `namespace A { const icon = (s: string) => s; export const x = icon('const'); }`,
      `namespace B { export function icon(s: string) { return s; } icon('exported'); }`,
      `namespace C { if (x) { var icon = id; } icon('var'); }`,
      `namespace D.E { let icon = id; icon('dotted'); }`,
      `namespace F { declare function icon(n: string): string; export const a = icon('ambient'); }`,
      `icon('outside');`,
    ].join('\n');
    expect(refs(src)).toEqual(['core:outside']);
  });

  it('tracks an aliased import by its local name', () => {
    const src = [
      `import { icon as i } from './icons.gen';`,
      `const f = (i) => i('shadowed');`,
      `const g = (icon) => i('other');`,
      `i('outside');`,
    ].join('\n');
    expect(refs(src)).toEqual(['core:other', 'core:outside']);
  });
});

it('keeps a rewritten parenthesized statement separate from its preceding keyword', () => {
  const prefix = `import { icon } from './icons.gen';\n`;
  const code = prefix + `if (enabled) show(); else(icon)('undo'); do(icon)('undo'); while (false);`;
  const rewritten = rewriteIconCalls(code, 'a.js', ns)!.code;
  expect('error' in parseModule(rewritten, 'a.js')).toBe(false);
  expect(collectIconRefs(rewritten, 'a.js')).toEqual(['core:undo', 'core:undo']);
  expect(rewritten).toContain('else void');
  expect(rewritten).toContain('do void');
});

it('resolves parameter decorators outside the function and defaults inside it', () => {
  const source = `
    import { icon } from './icons.gen';
    class Example {
      constructor(@inject(icon('constructor')) public icon: string) {}
      method(@inject(icon('method')) value = icon('default'), icon = local) {}
      destructure(@inject(icon('pattern')) { icon }: Options) {}
      rest(@inject(icon('rest')) ...icon: string[]) {}
    }
  `;
  expect(collectIconRefs(rewriteIconCalls(source, 'decorators.ts', ns)!.code, 'decorators.ts')).toEqual([
    'core:constructor', 'core:method', 'core:pattern', 'core:rest',
  ]);
});

it('only shadows icon with a namespace that has value declarations', () => {
  const source = `
    import { icon } from './icons.gen';
    namespace Types {
      namespace icon.Nested { export interface Options {} export type Alias = Options; }
      export const value = icon('type-only');
    }
    namespace Values {
      namespace icon.Nested { export const option = 1; }
      export const value = icon('value');
    }
    namespace Ambient {
      declare namespace icon { function local(): void; }
      export const value = icon('ambient');
    }
  `;
  expect(collectIconRefs(rewriteIconCalls(source, 'namespaces.ts', ns)!.code, 'namespaces.ts')).toEqual(['core:type-only']);
});

it('resolves exported values across namespace blocks at the same path', () => {
  const source = `
    import { icon } from './icons.gen';
    namespace Merged { export function icon(x: string) { return x; } }
    namespace Merged { export const value = icon('merged'); }
    namespace Merged.Child { export const value = icon('parent'); }
    namespace Dotted.Inner { export var icon = local; }
    namespace Dotted { export namespace Inner { export const value = icon('dotted'); } }
    namespace Nested { export namespace Inner { export const icon = local; } }
    namespace Nested { export namespace Inner { export const value = icon('nested'); } }
    namespace Private { const icon = local; }
    namespace Private { export const value = icon('private'); }
    namespace TypeOnly { export interface icon {} }
    namespace TypeOnly { export const value = icon('type-only'); }
    namespace Separate { namespace Inner { export const icon = local; } }
    namespace Separate { namespace Inner { export const value = icon('separate'); } }
  `;
  expect(collectIconRefs(rewriteIconCalls(source, 'namespaces.ts', ns)!.code, 'namespaces.ts')).toEqual([
    'core:private', 'core:type-only', 'core:separate',
  ]);
});
