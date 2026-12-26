import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/core';
import { decomposeRotation, formatMatrix, parseTransform } from './transform';
import { parseSvg } from '../read/parse';
import type { SvgPathNode } from '../types';
import { IDENTITY_MATRIX } from '../types';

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

describe('parseTransform: finite arguments that compose past the finite', () => {
  it('ignores the list with a warning', () => {
    const r = read('scale(1e200) scale(1e200)');
    expect(r.m).toEqual(IDENTITY_MATRIX);
    expect(r.warnings).toHaveLength(1);
    expect(r.warnings[0]).toMatch(/not finite/);
  });
});

describe('formatMatrix', () => {
  it('keeps a small scale that fixed places would round to 0', () => {
    const m = formatMatrix([0.0000004, 0, 0, 0.0000004, 10, 20])!;
    const back = parseTransform(m);
    expect(back[0]).toBeCloseTo(0.0000004, 12);
    expect(back[3]).toBeCloseTo(0.0000004, 12);
  });

  it('writes an ordinary matrix as before', () => {
    expect(formatMatrix([0.5, 0, 0, 2, 10.25, 20])).toBe('matrix(0.5 0 0 2 10.25 20)');
  });
});

describe('decomposeRotation', () => {
  it('refuses a scale near 1 that moves a wide shape visibly', () => {
    expect(decomposeRotation([1.00004, 0, 0, 1.00004, 0, 0], 0, 0, undefined, 50_000)).toBeNull();
    expect(decomposeRotation([1.00004, 0, 0, 1.00004, 0, 0], 0, 0)).not.toBeNull();
  });

  it('reads a scale near 1 on a wide rect as geometry, not a rotation', () => {
    const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><rect x="-50000" y="-5" width="100000" height="10" transform="scale(1.00004)"/></svg>');
    expect(boundsOfPath((nodes[0] as SvgPathNode).path).width).toBeCloseTo(100_004, 3);
  });
});
