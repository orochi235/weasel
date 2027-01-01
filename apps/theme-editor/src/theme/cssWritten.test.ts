import { describe, expect, it } from 'vitest';
import { markDeclarations } from './cssWritten';

describe('markDeclarations', () => {
  const written = (css: string) => markDeclarations(css).written;

  it('marks each declaration in place, the last without its semicolon', () => {
    expect(markDeclarations('.a { color: red; margin: 0 }').marked).toBe('.a { color: red;--wzl-written-0:0; margin: 0 ;--wzl-written-1:0}');
  });

  it('takes a nested rule for a rule, and a custom property holding a block for a declaration', () => {
    expect(written('.a { a:hover { color: red } --x: { b: c; d: e }; top: 0 }')).toEqual(['color: red', '--x: { b: c; d: e }', 'top: 0']);
  });

  it('reads past semicolons and braces in strings, urls, comments, and brackets', () => {
    expect(written('.a { content: "};"; background: url(a;b}) /* ; } */ red; --y: (a;b) }')).toEqual([
      'content: "};"', 'background: url(a;b})   red', '--y: (a;b)',
    ]);
  });

  it('marks nothing outside a block, nor a statement at-rule', () => {
    expect(written('@import "a:b"; @layer a, b; @media (width > 1px) { @layer c; .a { left: 0 } }')).toEqual(['left: 0']);
  });

  it('marks a declaration the source ends inside', () => {
    expect(written('.a { color: red')).toEqual(['color: red']);
  });
});
