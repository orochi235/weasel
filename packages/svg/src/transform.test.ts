import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/core';
import { decomposeRotation, formatMatrix, parseTransform } from './transform';
import { parseSvg } from './parse';
import type { SvgPathNode } from './types';
import { IDENTITY_MATRIX } from './types';

function read(attr: string): { m: readonly number[]; warnings: string[] } {
  const warnings: string[] = [];
  return { m: parseTransform(attr, (w) => warnings.push(w)), warnings };
}

describe('parseTransform', () => {
  it('composes a valid list, commas and whitespace between functions and arguments', () => {
    expect(read('translate(10, 20) scale(2)').m).toEqual([2, 0, 0, 2, 10, 20]);
    expect(read('translate(10 20),scale(2 3)').m).toEqual([2, 0, 0, 3, 10, 20]);
    expect(read('matrix(1,0,0,1,5,6)').warnings).toEqual([]);
  });

  it('reads arguments a minifier wrote with no separator where the sign or point starts a number', () => {
    expect(read('translate(10-20)')).toEqual({ m: [1, 0, 0, 1, 10, -20], warnings: [] });
    expect(read('translate(.5.5)').m).toEqual([1, 0, 0, 1, 0.5, 0.5]);
    expect(read('matrix(1 0 0 1-5 1e1)').m).toEqual([1, 0, 0, 1, -5, 10]);
    expect(read('translate(10,,20)').m).toEqual(IDENTITY_MATRIX);
    expect(read('translate(,10)').m).toEqual(IDENTITY_MATRIX);
  });

  it('reads nothing, or none, as the identity without a warning', () => {
    expect(read('').m).toEqual(IDENTITY_MATRIX);
    expect(read('  none ')).toEqual({ m: IDENTITY_MATRIX, warnings: [] });
  });

  it('ignores a whole list holding a function it cannot read, as a browser does', () => {
    for (const bad of [
      'translate(10) matrix(1 0 0 1 5)',
      'translate(10) foo(3) scale(2)',
      'translate(10) scale()',
      'rotate(30 5)',
      'skewX(10 20)',
      'translate(10) junk',
      'translate(10px)',
      'scale(1, 2, 3)',
      'scale(2),',
      ', scale(2)',
      'translate(1),,scale(2)',
    ]) {
      const { m, warnings } = read(bad);
      expect(m, bad).toEqual(IDENTITY_MATRIX);
      expect(warnings, bad).toHaveLength(1);
    }
  });

  it('names an unknown function, and only that, as unsupported', () => {
    expect(read('foo(3)').warnings[0]).toMatch(/unsupported transform function: foo/);
    expect(read('matrix(1 0 0 1 5)').warnings[0]).not.toMatch(/unsupported/);
  });
});

describe('parseTransform: a function named like an Object.prototype member', () => {
  it('is unsupported', () => {
    for (const name of ['constructor', 'valueOf', 'hasOwnProperty']) {
      const r = read(`${name}(1) translate(5 0)`);
      expect(r.m).toEqual(IDENTITY_MATRIX);
      expect(r.warnings[0]).toMatch(/unsupported transform function/);
    }
  });
});

describe('parseTransform: function names', () => {
  it('reads them only as SVG spells them, ignoring a miscapitalized one with a warning', () => {
    expect(read('skewX(0) skewY(0) scale(2)').m).toEqual([2, 0, 0, 2, 0, 0]);
    for (const bad of ['Scale(2)', 'skewx(10)', 'ROTATE(30)']) {
      const r = read(bad);
      expect(r.m, bad).toEqual(IDENTITY_MATRIX);
      expect(r.warnings[0], bad).toMatch(/unsupported transform function/);
    }
  });
});
