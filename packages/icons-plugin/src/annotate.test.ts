import { describe, expect, it } from 'vitest';
import { libraryAnnotations } from './annotate';

describe('libraryAnnotations', () => {
  it('annotates a ref inlined into a chunk that does not hold the module naming it', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star']);
    const out = library.renderChunk(`const s = 'lib:star';\n`, { fileName: 'b.js' });
    expect(out?.code).toContain(`/* @icon */ 'lib:star'`);
  });

  it('keeps an annotation right after a slash from forming a line comment', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star']);
    const out = library.renderChunk(`var s=n/'lib:star';g();`, { fileName: 'b.js' });
    expect(out?.code).toBe(`var s=n/ /* @icon */ 'lib:star';g();`);
  });

  it('checks a chunk that parses only as a script', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star']);
    expect(library.renderChunk(`var await = '\\u0041';\n`, { fileName: 'b.js' })).toBeNull();
    const out = library.renderChunk(`var await = 'lib:star';\n`, { fileName: 'b.js' });
    expect(out?.code).toBe(`var await = /* @icon */ 'lib:star';\n`);
  });

  it('annotates a ref in a JSX attribute of a .js chunk as an expression', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star']);
    const out = library.renderChunk(`export const b = <B icon="lib:star" title='lib:star' />;\n`, { fileName: 'b.js' });
    expect(out?.code).toBe(`export const b = <B icon={/* @icon */ "lib:star"} title={/* @icon */ 'lib:star'} />;\n`);
    expect(library.stripped({ 'b.js': { type: 'chunk', code: out!.code } })).toBeUndefined();
  });

  it("keeps a JSX attribute's decoded value when it becomes an expression", () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['ui:close', 'ui:a\\b']);
    const out = library.renderChunk(`export const b = <B a="ui&#58;close" b='ui&#x3a;close' c="ui:a\\b" d="ui:close" />;\n`, { fileName: 'b.js' });
    expect(out?.code).toBe(
      `export const b = <B a={/* @icon */ "ui:close"} b={/* @icon */ 'ui:close'} c={/* @icon */ "ui:a\\\\b"} d={/* @icon */ "ui:close"} />;\n`,
    );
  });

  it('matches JSX named entities by their decoded values', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['ui:&copy;', 'ui:é', 'ui:&unknown;']);
    const code = `export const b = <B label="ui:&copy;" icon="ui:&eacute;" title="ui:&unknown;" />;`;
    const out = library.renderChunk(code, { fileName: 'b.jsx' });
    expect(out?.code).toBe(`export const b = <B label="ui:&copy;" icon={/* @icon */ "ui:é"} title={/* @icon */ "ui:&unknown;"} />;`);
  });

  it('finds a ref however its literal spells it, when the chunk holds no plain spelling', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['ui:close']);
    for (const literal of ['`ui:\\\nclose`', "'ui\\:close'", '"\\x75i:close"', '<B a="ui&#58;close" />']) {
      const code = `export const s = ${literal};\n`;
      expect(library.stripped({ 'b.js': { type: 'chunk', code } }), code).toMatch(/ui:close/);
      const out = library.renderChunk(code, { fileName: 'b.js' });
      expect(library.stripped({ 'b.js': { type: 'chunk', code: out!.code } }), code).toBeUndefined();
    }
  });

  it('reports a literal that lost its annotation while another kept one', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star', 'lib:moon']);
    const code = `const s = /* @icon */ 'lib:star';\nconst m = 'lib:moon';\n`;
    expect(library.stripped({ 'a.js': { type: 'chunk', code } })).toMatch(/lib:moon/);
  });

  it('reads a minifier-made template literal as a literal', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star']);
    expect(library.stripped({ 'a.js': { type: 'chunk', code: 'var e=`lib:star`;' } })).toMatch(/lib:star/);
  });

  it('passes a ref whose literal the bundle dropped altogether', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star', 'lib:moon']);
    expect(library.stripped({ 'a.js': { type: 'chunk', code: `const s = /* @icon */ 'lib:star';\n` } })).toBeUndefined();
  });

  it('forgets a module that no longer names a ref', () => {
    const library = libraryAnnotations();
    library.record('a.ts', ['lib:star']);
    library.record('a.ts', []);
    expect(library.stripped({ 'a.js': { type: 'chunk', code: `const s = 'lib:star';\n` } })).toBeUndefined();
  });
});
