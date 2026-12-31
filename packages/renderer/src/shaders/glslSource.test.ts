import { describe, expect, it } from 'vitest';
import { expandedGlsl, glslInteger, scanGlsl } from './glslSource';

const texts = (source: string) => scanGlsl(source)?.tokens.map((t) => t.text).join(' ') ?? null;

describe('glslInteger', () => {
  it('evaluates literals and operators', () => {
    expect(glslInteger(['(', '2', '-', '2', ')'])).toBe(0);
    expect(glslInteger(['0x10', '+', '010', '*', '2'])).toBe(32);
    expect(glslInteger(['7', '/', '-', '2'])).toBe(-3);
  });

  it('evaluates long generated conditions without recursing', () => {
    const count = 15_000;
    const chain = (op: string) => Array.from({ length: 2 * count + 1 }, (_, i) => i % 2 ? op : '1');
    expect(glslInteger(chain('+'))).toBe(count + 1);
    expect(glslInteger(chain('||'))).toBe(1);
    expect(glslInteger([...Array<string>(count).fill('('), '1', ...Array<string>(count).fill(')')])).toBe(1);
    expect(glslInteger([...Array<string>(count).fill('!'), '1'])).toBe(1);
    expect(glslInteger(['1', '||', '1', '/', '0'])).toBe(1);
    expect(glslInteger(['1', '/', '0', '||', '1'])).toBeNull();
  });

  it('is null where 32-bit signed, 32-bit unsigned and 64-bit arithmetic disagree', () => {
    expect(glslInteger('( ~ 0u >> 31 ) == 1u'.split(' '))).toBeNull();
    expect(glslInteger('0x7fffffff + 1 > 0'.split(' '))).toBeNull();
    expect(glslInteger('~ 0'.split(' '))).toBe(-1);
  });

  it('is null for a malformed expression, a name, or a division by zero', () => {
    expect(glslInteger(['1', '+'])).toBeNull();
    expect(glslInteger(['X'])).toBeNull();
    expect(glslInteger(['1', '/', '0'])).toBeNull();
    expect(glslInteger(['0x100000000'])).toBeNull();
  });
});

describe('scanGlsl conditions', () => {
  const pick = (condition: string, defines = '') => texts(`${defines}\n#if ${condition}\nyes\n#else\nno\n#endif\n`);

  it('expands a function-like macro in a condition', () => {
    expect(pick('ENABLED(1)', '#define ENABLED(x) ((x) != 0)')).toBe('yes');
    expect(pick('ENABLED(0)', '#define ENABLED(x) ((x) != 0)')).toBe('no');
    expect(pick('defined ENABLED && ENABLED(2)', '#define ENABLED(x) ((x) != 0)')).toBe('yes');
  });

  it('settles a logical operator one known side decides, and no other', () => {
    expect(pick('1 || defined(GL_EXT_clip_cull_distance)')).toBe('yes');
    expect(pick('defined(GL_EXT_clip_cull_distance) || 1')).toBe('yes');
    expect(pick('0 && defined(GL_EXT_clip_cull_distance)')).toBe('no');
    expect(pick('GL_EXT_clip_cull_distance && 0')).toBe('no');
    expect(pick('defined(GL_EXT_clip_cull_distance) && 1')).toBeNull();
    expect(pick('defined(GL_EXT_clip_cull_distance) + 1')).toBeNull();
    expect(pick('1 || (')).toBeNull();
  });

  it('gives up where the drivers\' integer arithmetic could pick different branches', () => {
    expect(pick('(~0u >> 31) == 1u')).toBeNull();
    expect(pick('~0u != 0')).toBe('yes');
  });

  it('takes __VERSION__ from the #version line, and as 100 without one', () => {
    expect(pick('__VERSION__ == 300', '#version 300 es')).toBe('yes');
    expect(pick('__VERSION__ == 100', '#version 100')).toBe('yes');
    expect(pick('__VERSION__ == 100')).toBe('yes');
  });

  it('reads an undefined name as 0 and a macro by its value', () => {
    expect(pick('UNDEFINED_NAME')).toBe('no');
    expect(pick('LEVEL > 1', '#define LEVEL 2')).toBe('yes');
  });
});

describe('scanGlsl expansion', () => {
  it('expands arguments first, then rescans, never re-expanding a macro inside itself', () => {
    expect(texts('#define a a + 1\n#define F(x) (x * 2)\n#define G F\nG(a) F(F(1))')).toBe('( a + 1 * 2 ) ( ( 1 * 2 ) * 2 )');
  });

  it('takes a call across lines, and leaves a function-like name with no call alone', () => {
    expect(texts('#define F(x, y) x - y\nF(\n  1,\n  2\n) F;')).toBe('1 - 2 F ;');
  });

  it('follows #undef and redefinition between uses', () => {
    expect(texts('#define V 1\nV\n#undef V\nV\n#define V 2\nV')).toBe('1 V 2');
  });

  it('follows CRLF and spliced lines in definitions and calls', () => {
    expect(texts('#define F(x) \\\r\n  (x + 1)\r\nF(\\\r\n2)\r\n')).toBe('( 2 + 1 )');
  });

  it('traces each token to its spelling and its outermost call', () => {
    const source = '#define OUT out\n#define DECL(t) OUT t c;\nDECL(vec4)';
    const scan = scanGlsl(source)!;
    const [out, type] = scan.tokens;
    expect(source.slice(out.start, out.end)).toBe('out');
    expect(out.start).toBe(source.indexOf('out'));
    expect(source.slice(type.start, type.end)).toBe('vec4');
    expect(out.call && source.slice(out.call.start, out.call.end)).toBe('DECL(vec4)');
    expect(type.call).toBe(out.call);
  });

  it('is null where a macro the kit cannot expand is used, a call is unclosed, or its arguments miscount', () => {
    expect(texts('#define CAT(a, b) a ## b\nfloat x;')).toBe('float x ;');
    expect(texts('#define CAT(a, b) a ## b\nCAT(x, y);')).toBeNull();
    expect(texts('#define F(x) x\nF(1')).toBeNull();
    expect(texts('#define F(x) x\nF(1, 2)')).toBeNull();
    expect(texts('#define F(x) x\nF\n#define Y\n(1)')).toBeNull();
  });

  it('records calls whose expansion vanishes', () => {
    const source = '#define EMPTY\nEMPTY float x;';
    const scan = scanGlsl(source)!;
    expect(scan.calls.map(({ start, end }) => source.slice(start, end))).toEqual(['EMPTY']);
  });
});

describe('expandedGlsl', () => {
  it('expands a function-like macro whose argument is a macro for gl_FragCoord', () => {
    expect(expandedGlsl('#define PIXEL gl_FragCoord\n#define X(p) ((p).x)\nvoid main() { float v = X(PIXEL); }'))
      .toBe('void main ( ) { float v = ( ( gl_FragCoord ) . x ) ; }');
  });
});
