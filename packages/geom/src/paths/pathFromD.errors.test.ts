import { describe, expect, it } from 'vitest';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import { pathFromD } from './pathFromD';

// SVG 2, "Path data errors": a path is rendered up to, but not including,
// the command containing the first error, and path data must begin with a
// moveto.
function read(d: string): { commands: number[]; coords: number[]; warnings: string[] } {
  const warnings: string[] = [];
  const path = pathFromD(d, (m) => warnings.push(m));
  return { commands: Array.from(path.commands), coords: Array.from(path.coords), warnings };
}

describe('pathFromD and path data in error', () => {
  it('draws nothing when the data does not begin with a moveto', () => {
    const out = read('L10 10 L20 0');
    expect(out.commands).toEqual([]);
    expect(out.warnings).toEqual([expect.stringMatching(/moveto/)]);
  });

  it('draws nothing when numbers come before the first command', () => {
    const out = read('10 20 M0 0 L5 5');
    expect(out.commands).toEqual([]);
    expect(out.warnings).toEqual([expect.stringMatching(/moveto/)]);
  });

  it('reads data that opens with whitespace', () => {
    expect(read(' \n\tM0 0 L5 5').commands).toEqual([PATH_M, PATH_L]);
  });

  it('stops at a command with too few arguments', () => {
    const out = read('M0 0 L10 10 L 20 l5 5');
    expect(out.commands).toEqual([PATH_M, PATH_L]);
    expect(out.coords).toEqual([0, 0, 10, 10]);
    expect(out.warnings).toEqual([expect.stringMatching(/L.*argument/)]);
  });

  it('stops after a closepath followed by numbers', () => {
    const out = read('M0 0 L10 0 L10 10 Z 5 5 L20 20');
    expect(out.commands).toEqual([PATH_M, PATH_L, PATH_L, PATH_Z]);
    expect(out.warnings).toEqual([expect.stringMatching(/Z.*no arguments/)]);
  });

  it('keeps the whole groups of a repeated command before a short one, and says the path ends after them', () => {
    const out = read('M0 0 L10 10 20 20 30 Z');
    expect(out.commands).toEqual([PATH_M, PATH_L, PATH_L]);
    expect(out.coords).toEqual([0, 0, 10, 10, 20, 20]);
    expect(out.warnings).toEqual([expect.stringMatching(/ends after its last whole group/)]);
  });

  it('draws nothing after an unknown command, even one that comes first', () => {
    const out = read('X M0 0 L10 0');
    expect(out.commands).toEqual([]);
    expect(out.warnings).toEqual([expect.stringMatching(/unknown path command: X/)]);
  });

  it('stops at a character in the arguments that is no number', () => {
    const out = read('M0 0 L10% 20 L30 40');
    expect(out.commands).toEqual([PATH_M]);
    expect(out.warnings).toEqual([expect.stringMatching(/L.*cannot read.*before it/)]);
    const after = read('M0 0 L10 20 % L30 40');
    expect(after.commands).toEqual([PATH_M, PATH_L]);
    expect(after.coords).toEqual([0, 0, 10, 20]);
  });

  it('stops at an arc whose flag is not 0 or 1', () => {
    const out = read('M0 0 A5 5 0 2 1 10 10 L20 20');
    expect(out.commands).toEqual([PATH_M]);
    expect(out.warnings).toHaveLength(1);
  });

  it('stops at a moveto with one coordinate', () => {
    const out = read('M 10');
    expect(out.commands).toEqual([]);
    expect(out.warnings).toHaveLength(1);
  });

  it('reads well-formed data without a warning', () => {
    const out = read('M0 0 l10 0 a1 1 0 01 2 2 z m5 5 h1');
    expect(out.warnings).toEqual([]);
    expect(out.commands[0]).toBe(PATH_M);
  });

  it('stops at an arc with a number past the double range', () => {
    const out = read('M0 0 A1e400 5 0 0 1 10 0 l5 0');
    expect(out.commands).toEqual([PATH_M]);
    expect(out.warnings).toEqual([expect.stringMatching(/A.*argument/)]);
  });

  it('stops at a line with a number past the double range, rather than sliding the numbers after it', () => {
    const out = read('M0 0 L1e400 5 10 10');
    expect(out.commands).toEqual([PATH_M]);
    expect(out.warnings).toEqual([expect.stringMatching(/L.*argument/)]);
  });

  it('draws an arc whose radius dwarfs its chord as the near-straight curve it is', () => {
    const out = read('M0 0 A1e200 5 0 0 1 10 0 l0 5');
    expect(out.warnings).toEqual([]);
    expect(out.coords.slice(-4)).toEqual([10, 0, 10, 5]);
  });

  it('stops at a character SVG cannot read after a closepath', () => {
    const out = read('M0 0 L10 0 Z? M20 20 L30 30');
    expect(out.commands).toEqual([PATH_M, PATH_L, PATH_Z]);
    expect(out.warnings).toEqual([expect.stringMatching(/Z/)]);
    expect(read('M0 0 L10 0 Z, M20 20').commands).toEqual([PATH_M, PATH_L, PATH_Z]);
  });

  it.each([
    ['a doubled comma', 'M0 0 L5 5 L10,,10 L20 20', [0, 0, 5, 5]],
    ['a comma before the first argument', 'M0 0 L5 5 L,10 10 L20 20', [0, 0, 5, 5]],
    ['a comma with no argument after it', 'M0 0 L5 5 L10 10, L20 20', [0, 0, 5, 5, 10, 10]],
    ['a doubled comma in an arc', 'M0 0 L5 5 A5 5 0 0,,1 10 10 L20 20', [0, 0, 5, 5]],
  ])('ends the path at %s, as SVG allows one comma between two arguments', (_name, d, coords) => {
    const out = read(d);
    expect(out.coords).toEqual(coords);
    expect(out.warnings).toHaveLength(1);
  });

  it('reads one comma between arguments, and an arc flag with none', () => {
    expect(read('M0,0 L 10 , 10 A5,5,0,0,1,20,20 a5 5 0 1020 0').warnings).toEqual([]);
  });
});
