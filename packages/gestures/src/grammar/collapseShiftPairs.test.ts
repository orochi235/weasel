import { describe, it, expect } from 'vitest';
import { collapseShiftPairs } from './collapseShiftPairs';

describe('collapseShiftPairs', () => {
  it('passes singletons through unchanged', () => {
    expect(collapseShiftPairs([])).toEqual([]);
    expect(collapseShiftPairs(['[initial] keyDown(z) +mod']))
      .toEqual(['[initial] keyDown(z) +mod']);
  });

  it('folds a Cmd+] / Cmd+Shift+] pair into Cmd+?Shift+]', () => {
    const folded = collapseShiftPairs([
      '[initial] keyDown(]) +mod',
      '[initial] keyDown(]) +mod +shift',
    ]);
    expect(folded).toEqual(['[initial] keyDown(]) +mod ?shift']);
  });

  it('preserves order — keeps the first member of the fold-pair in place', () => {
    const folded = collapseShiftPairs([
      '[initial] keyDown(other) +mod',
      '[initial] keyDown(]) +mod',
      '[initial] keyDown(]) +mod +shift',
      '[initial] keyDown(third)',
    ]);
    expect(folded).toEqual([
      '[initial] keyDown(other) +mod',
      '[initial] keyDown(]) +mod ?shift',
      '[initial] keyDown(third)',
    ]);
  });

  it('does not fold pairs that differ in other modifiers (alt/ctrl/meta)', () => {
    const folded = collapseShiftPairs([
      '[initial] keyDown(z) +mod',
      '[initial] keyDown(z) +mod +alt',
    ]);
    // Different in alt, not shift — leave untouched.
    expect(folded).toHaveLength(2);
  });

  it('does not fold pairs that differ in gesture / arg / target / phase', () => {
    expect(collapseShiftPairs([
      '[initial] keyDown(a) +mod',
      '[initial] keyDown(b) +mod +shift',
    ])).toHaveLength(2);
    expect(collapseShiftPairs([
      '[initial] click => empty +mod',
      '[engaged] click => empty +mod +shift',
    ])).toHaveLength(2);
  });

  it('does not re-fold an already-optional shift', () => {
    expect(collapseShiftPairs([
      '[initial] keyDown(a) +mod ?shift',
      '[initial] keyDown(a) +mod',
    ])).toHaveLength(2);
  });

  it('reads a key route\'s optional modifiers as the route\'s own', () => {
    expect(collapseShiftPairs([
      '[*:*] keyDown(a?alt)',
      '[*:*] keyDown(a) ?alt +shift',
    ])).toEqual(['[*:*] keyDown(a?alt) ?shift']);
  });

  it('folds routes that spell one key differently: an alias, or another letter case', () => {
    expect(collapseShiftPairs(['[*:*] keyDown(Esc)', '[*:*] keyDown(Escape) +shift'])).toEqual(['[*:*] keyDown(Esc) ?shift']);
    expect(collapseShiftPairs(['[*:*] keyDown(a)', '[*:*] keyDown(A) +shift'])).toEqual(['[*:*] keyDown(a) ?shift']);
  });

  it('folds routes that list the same phases in another order', () => {
    expect(collapseShiftPairs(['[initial,engaged] click', '[engaged,initial] click +shift']))
      .toEqual(['[initial,engaged] click ?shift']);
  });

  it('folds MIME lists that hold the same globs in another order or case', () => {
    expect(collapseShiftPairs(['[*:*] drop(image/*|text/plain)', '[*:*] drop(Text/Plain|image/*) +shift']))
      .toEqual(['[*:*] drop(image/*|text/plain) ?shift']);
  });

  it('folds routes whose modifiers ask the same of every physical key, however they name them', () => {
    // Ctrl and Meta already satisfy Mod on both platforms.
    expect(collapseShiftPairs(['[*:*] click +ctrl +meta', '[*:*] click +ctrl +meta +mod +shift']))
      .toEqual(['[*:*] click ?shift +ctrl +meta']);
    // Mod is Meta on a Mac and Ctrl elsewhere, so `+mod` and `+meta` differ off a Mac.
    expect(collapseShiftPairs(['[*:*] click +mod', '[*:*] click +meta +shift'])).toHaveLength(2);
  });

  it('folds MIME filters the matcher reads alike: parameters dropped, catch-alls one, a covered glob nothing', () => {
    expect(collapseShiftPairs(['[*:*] paste(text/plain;charset=utf-8)', '[*:*] paste(text/plain) +shift']))
      .toEqual(['[*:*] paste(text/plain;charset=utf-8) ?shift']);
    expect(collapseShiftPairs(['[*:*] drop(*/*)', '[*:*] drop(*|image/png) +shift'])).toHaveLength(1);
    expect(collapseShiftPairs(['[*:*] drop(image/*)', '[*:*] drop(image/png|image/*) +shift'])).toHaveLength(1);
    expect(collapseShiftPairs(['[*:*] drop(image/*)', '[*:*] drop(image/png) +shift'])).toHaveLength(2);
  });

  it('folds phase lists that accept the same engagement states, and keeps `[*]` apart from `[*:*]`', () => {
    expect(collapseShiftPairs(['[*:*] click', '[*:initial,*:engaged] click +shift'])).toEqual(['[*:*] click ?shift']);
    expect(collapseShiftPairs(['[*:*] click', '[initial,engaged] click +shift'])).toHaveLength(2);
    expect(collapseShiftPairs(['[*:*] click', '[*] click +shift'])).toHaveLength(2);
    expect(collapseShiftPairs(['[rect:*] click', '[rect:initial,rect:engaged] click +shift'])).toHaveLength(1);
  });
});
