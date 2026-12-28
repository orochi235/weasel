import { describe, expect, it } from 'vitest';
import { collectIconRefs } from './collect';
import { readGens } from './gens';

describe('collectIconRefs', () => {
  it('finds annotated literals in either quote style, and nothing else', () => {
    const code = `a(/* @icon */ 'core:undo'); b(/* @icon */"ui:close"); c('core:redo');`;
    expect(collectIconRefs(code).sort()).toEqual(['core:undo', 'ui:close']);
  });

  it('skips an annotation inside a line comment or a string', () => {
    const code = `// /* @icon */ 'gone:x'\nconst s = "/* @icon */ 'gone:y'";\nf(/* @icon */ 'core:undo');`;
    expect(collectIconRefs(code)).toEqual(['core:undo']);
  });

  it('collects real annotations in CommonJS with a top-level return', () => {
    const example = `module.exports = "Use /* @icon */ 'example:demo' here";`;
    expect(collectIconRefs(`${example} return;`, 'example.cjs')).toEqual([]);
    expect(collectIconRefs(`${example} return /* @icon */ 'ui:star';`, 'example.cjs')).toEqual(['ui:star']);
  });

  it('reads a module that does not parse as the parsed path would', () => {
    const literals = 'a(/* @icon */ `core:tick`); b(/* @icon */ \'core:\\ud800\'); c(/* @icon */ "core:caf\\xe9");';
    const parsed = collectIconRefs(literals);
    expect(parsed.sort()).toEqual(['core:caf\u00e9', 'core:tick', 'core:\ud800'].sort());
    expect(collectIconRefs(`${literals} const = ;`).sort()).toEqual(parsed.sort());
  });

  it('keeps a ref holding a CRLF line continuation in a module that does not parse', () => {
    expect(collectIconRefs("a(/* @icon */ 'core:a\\\r\nb'); const = ;")).toEqual(['core:ab']);
  });

  it('steps over the comments between an annotation and its literal, parsed or not', () => {
    const code = [
      `a(/* @icon */ /* explanation */ 'core:undo');`,
      `b(/* @icon */ // why, 'core:not'\n  /** more **/ "core:redo");`,
      `c(/* @icon */ /* a */ x, /* b */ 'core:other');`,
    ].join('\n');
    expect(collectIconRefs(code).sort()).toEqual(['core:redo', 'core:undo']);
    expect(collectIconRefs(`${code} const = ;`).sort()).toEqual(['core:redo', 'core:undo']);
  });

  it('tells a substitution from an escaped one in a module that does not parse', () => {
    const code = 'a(/* @icon */ `ui:\\${badge}`); b(/* @icon */ `ui:$\\{badge}`); c(/* @icon */ `ui:\\\\${badge}`);';
    expect(collectIconRefs(code)).toEqual(['ui:${badge}', 'ui:${badge}']);
    expect(collectIconRefs(`${code} const = ;`)).toEqual(['ui:${badge}', 'ui:${badge}']);
  });
});

it('scans CommonJS source with script-only syntax and a top-level return', () => {
  const code = `
    var await = "/* @icon */ 'missed:false'";
    require('./icons.gen.cjs');
    return use(/* @icon */ 'core:undo');
  `;
  expect(readGens(code, 'entry.cjs')).toMatchObject({ uses: [{ kind: 'require-call', spec: './icons.gen.cjs' }] });
  expect(collectIconRefs(code, 'entry.cjs')).toEqual(['core:undo']);
});
