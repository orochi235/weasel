import { describe, expect, it } from 'vitest';
import { liftDirectives } from './wgslLexical';

describe('liftDirectives', () => {
  it('takes the directives opening each source, comments among them, and leaves the rest', () => {
    const frag = '/* note */ enable f16;\n// why\ndiagnostic(off, derivative_uniformity);\nfn fragment() {}';
    const { directives, bodies } = liftDirectives(frag, 'requires readonly_and_readwrite_storage_textures;\nfn vertex() {}', 'fn x() {}');
    expect(directives).toBe(
      '/* note */ enable f16;\n// why\ndiagnostic(off, derivative_uniformity);\nrequires readonly_and_readwrite_storage_textures;\n');
    expect(bodies).toEqual(['\nfn fragment() {}', '\nfn vertex() {}', 'fn x() {}']);
  });

  it('keeps comments with semicolons inside the complete directive', () => {
    const directive = 'diagnostic /* comment */ (off, /* nested /* ; */ */ // ;\n derivative_uniformity);';
    expect(liftDirectives(directive + '\nfn fragment() {}')).toEqual({
      directives: directive + '\n', bodies: ['\nfn fragment() {}'],
    });
  });

  it('leaves a diagnostic attribute, which is no directive, where it is', () => {
    const src = '@diagnostic(off, derivative_uniformity) fn fragment() {}';
    expect(liftDirectives(src)).toEqual({ directives: '', bodies: [src] });
  });
});
