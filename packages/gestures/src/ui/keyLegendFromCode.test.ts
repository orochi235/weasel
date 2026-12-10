import { describe, expect, it } from 'vitest';
import { keyLegendFromCode } from './keyLegendFromCode';

describe('keyLegendFromCode', () => {
  it('prints letters and digits as their characters', () => {
    expect(keyLegendFromCode('KeyQ', { platform: 'macos' })).toEqual({ label: 'Q' });
    expect(keyLegendFromCode('Digit7', { platform: 'windows' })).toEqual({ label: '7' });
  });

  it('prints either side of a modifier as that modifier, per platform', () => {
    expect(keyLegendFromCode('MetaLeft', { platform: 'macos' })).toEqual({ label: '⌘', modifier: true });
    expect(keyLegendFromCode('MetaRight', { platform: 'windows' })).toEqual({ label: '⊞', modifier: true });
    expect(keyLegendFromCode('AltRight', { platform: 'linux', legend: 'text' })).toEqual({ label: 'Alt', modifier: true });
    expect(keyLegendFromCode('ShiftLeft', { platform: 'macos', labels: { Shift: 'Umschalt' } })).toEqual({ label: 'Umschalt', modifier: true });
  });

  it('prints named keys as keyLegendFromKey does', () => {
    expect(keyLegendFromCode('Escape', { platform: 'macos' })).toEqual({ label: '⎋' });
    expect(keyLegendFromCode('Escape', { platform: 'windows' })).toEqual({ label: 'Esc' });
    expect(keyLegendFromCode('NumpadEnter', { platform: 'windows' })).toEqual({ label: 'Enter' });
    expect(keyLegendFromCode('F11', { platform: 'linux' })).toEqual({ label: 'F11' });
  });

  it('prints punctuation as a US keyboard does', () => {
    expect(keyLegendFromCode('BracketLeft')).toEqual({ label: '[' });
    expect(keyLegendFromCode('Backquote')).toEqual({ label: '`' });
  });

  it('prints a numpad key as the key it sends', () => {
    expect(['Numpad5', 'NumpadAdd', 'NumpadSubtract', 'NumpadDecimal'].map((c) => keyLegendFromCode(c).label))
      .toEqual(['5', '+', '-', '.']);
  });

  it('prints the legacy OS key code as the Windows or Super key', () => {
    expect(keyLegendFromCode('OSLeft', { platform: 'windows' })).toEqual({ label: '⊞', modifier: true });
  });

  it('takes a punctuation key\'s label by the key it sends, as it does a letter\'s', () => {
    expect(keyLegendFromCode('BracketLeft', { labels: { '[': 'Ü' } })).toEqual({ label: 'Ü' });
    expect(keyLegendFromCode('Semicolon', { labels: { ';': 'Ö' } })).toEqual({ label: 'Ö' });
    expect(keyLegendFromCode('KeyZ', { labels: { z: 'Я' } })).toEqual({ label: 'Я' });
  });

  it('takes a label by code before the tables', () => {
    expect(keyLegendFromCode('KeyZ', { labels: { KeyZ: 'Y' } })).toEqual({ label: 'Y' });
    expect(keyLegendFromCode('ShiftLeft', { platform: 'macos', labels: { shift: 'Umschalt' } })).toEqual({ label: 'Umschalt', modifier: true });
    expect(keyLegendFromCode('constructor', { platform: 'macos', labels: {} })).toEqual({ label: 'constructor' });
  });
});
