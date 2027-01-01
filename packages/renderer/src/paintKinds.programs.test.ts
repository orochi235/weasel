import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import { paintReadsRawPosition } from './paintedBounds';
import {
  _resetPaintDrawKindsForTests, getPaintDrawKind, paintDrawKindRegistry, registerPaintDrawKind, type PaintDrawKind,
} from './paintKinds';
import { kindProgram } from './shaders/kindPrograms';
import { programSourceOf } from './shaders/programSources';
import {
  _resetProgramRegistryForTests, getProgramSource, programSourceRegistry, registerProgram,
} from './shaders/registerProgram';

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => {
  _resetPaintDrawKindsForTests();
  _resetProgramRegistryForTests();
  vi.restoreAllMocks();
});

const A = { glsl: { vert: 'void main() {}', frag: 'void main() { /* a */ }' } };
const B = { glsl: { vert: 'void main() {}', frag: 'void main() { /* b */ }' } };
const kind = (programs: PaintDrawKind['programs'], id = 'k'): PaintDrawKind => ({ id, bind: () => null, programs });
const sourceIn = (id: string, program = 'p') => programSourceOf(kindProgram(id, program));

describe('the shader programs a paint draw kind declares', () => {
  it('are found under the kind and not in the registered programs', () => {
    registerPaintDrawKind(kind({ p: A }));
    expect(sourceIn('k')).toEqual(A);
    expect(getProgramSource('p')).toBeNull();
    expect(programSourceRegistry.entries()).toEqual([]);
  });

  it('are the live registration\'s: an override\'s, then the uncovered kind\'s, then none', () => {
    const under = registerPaintDrawKind(kind({ p: A }));
    const over = registerPaintDrawKind(kind({ p: B }));
    expect(sourceIn('k')).toEqual(B);
    over();
    expect(sourceIn('k')).toEqual(A);
    under();
    expect(sourceIn('k')).toBeNull();
  });

  it('of a buried kind are not read through an override declaring none', () => {
    registerPaintDrawKind(kind({ p: A }));
    registerPaintDrawKind(kind(undefined));
    expect(sourceIn('k')).toBeNull();
  });

  it('of a fallback registered after an override wait beneath it', () => {
    const offApp = registerPaintDrawKind(kind({ p: B }));
    registerPaintDrawKind(kind({ p: A }), { fallback: true });
    expect(sourceIn('k')).toEqual(B);
    offApp();
    expect(sourceIn('k')).toEqual(A);
  });

  it('hold an id beside another kind and registerProgram, each with its own source', () => {
    registerProgram('p', { glsl: { frag: 'void main() { /* app */ }' } });
    registerPaintDrawKind(kind({ p: A }));
    registerPaintDrawKind(kind({ p: B }, 'other'));
    expect([sourceIn('k'), sourceIn('other')]).toEqual([A, B]);
    expect(getProgramSource('p')?.glsl?.frag).toContain('app');
  });

  it('stay as registered when the caller writes to its own source objects', () => {
    const glsl = { vert: 'void main() {}', frag: 'void main() { /* first */ }' };
    registerPaintDrawKind(kind({ p: { glsl } }));
    glsl.frag = 'void main() { /* written later */ }';
    expect(sourceIn('k')?.glsl?.frag).toContain('first');
  });

  it.each([
    ['cannot be assembled', { wgsl: { frag: '@vertex fn vs() {} @fragment fn fs() {}', vert: 'fn vertex() {}' } }],
    ['is empty', {} as NonNullable<PaintDrawKind['programs']>[string]],
  ])('refuse the kind when one of them %s, leaving the kind it would have covered', (_why, broken) => {
    registerPaintDrawKind(kind({ p: A }));
    const before = getPaintDrawKind('k');
    const version = paintDrawKindRegistry.getVersion();
    expect(() => registerPaintDrawKind(kind({ p: B, broken }))).toThrow();
    expect(getPaintDrawKind('k')).toBe(before);
    expect(sourceIn('k')).toEqual(A);
    expect(paintDrawKindRegistry.getVersion()).toBe(version);
  });

  it('decide, each for its own kind, whether a paint reads its fragment position raw', () => {
    const raw = { glsl: { vert: 'void main() {}', frag: 'out vec4 o; void main() { o = vec4(gl_FragCoord.x); }' } };
    const reads = (id: string) => paintReadsRawPosition({ kind: id } as unknown as Paint);
    registerProgram('p', raw);
    registerPaintDrawKind(kind({ p: A }));
    registerPaintDrawKind(kind({ p: raw }, 'other'));
    expect([reads('k'), reads('other')]).toEqual([false, true]);
    const off = registerPaintDrawKind(kind({ p: raw }));
    expect(reads('k')).toBe(true);
    off();
    expect(reads('k')).toBe(false);
  });
});

it('rejects an inline GLSL paint program without a vertex stage at registration', () => {
  // @ts-expect-error A paint's GLSL source must declare a vertex stage.
  const invalid = kind({ p: { glsl: { frag: 'void main() {}' } } });
  expect(() => registerPaintDrawKind(invalid)).toThrow(/kind "k".*program "p".*vertex stage/);
  expect(getPaintDrawKind('k')).toBeUndefined();
});
