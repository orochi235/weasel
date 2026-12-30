import { describe, expect, it } from 'vitest';
import { keyLegendsFromChord } from './keyLegendsFromChord';

const labels = (chord: string, platform: 'macos' | 'windows') => keyLegendsFromChord(chord, { platform }).map((k) => k.label);

describe('keyLegendsFromChord', () => {
  it('reads Mod as the platform’s own modifier', () => {
    expect(labels('Mod+Shift+Z', 'macos')).toEqual(['⌘', '⇧', 'Z']);
    expect(labels('Mod+Shift+Z', 'windows')).toEqual(['Ctrl', '⇧', 'Z']);
  });

  it('reads a named key, a lone modifier, and the plus key', () => {
    expect(labels('Escape', 'windows')).toEqual(['Esc']);
    expect(labels('Alt', 'windows')).toEqual(['Alt']);
    expect(labels('Mod++', 'windows')).toEqual(['Ctrl', '+']);
  });

  it('reads Ctrl and Meta as modifiers, and keeps every key after them', () => {
    expect(labels('Ctrl+Z', 'windows')).toEqual(['Ctrl', 'Z']);
    expect(labels('Meta+K', 'macos')).toEqual(['⌘', 'K']);
    expect(labels('Mod+K+L', 'windows')).toEqual(['Ctrl', 'K', 'L']);
  });

  it('draws modifiers in one order, once each, with or without a key', () => {
    expect(labels('Shift+Mod', 'macos')).toEqual(['⌘', '⇧']);
    expect(labels('Mod+Mod', 'macos')).toEqual(['⌘']);
    expect(labels('Shift+Mod+Z', 'macos')).toEqual(['⌘', '⇧', 'Z']);
  });

  it('reads a chord broken across lines after a plus as one written on one line', () => {
    expect(labels('Mod+\nShift+Z', 'macos')).toEqual(['⌘', '⇧', 'Z']);
  });

  it('reads the space key as KeyboardEvent.key names it, alone or after a modifier', () => {
    expect(labels(' ', 'windows')).toEqual(['Space']);
    expect(labels('Ctrl+ ', 'windows')).toEqual(['Ctrl', 'Space']);
    expect(labels('Mod++ ', 'windows')).toEqual(['Ctrl', '+']);
  });

  it('reads an empty chord as no keys', () => {
    expect(labels('', 'windows')).toEqual([]);
    expect(labels('  ', 'macos')).toEqual([]);
  });

  it('draws once a modifier that Mod and its platform key both name', () => {
    expect(labels('Mod+Ctrl+F', 'windows')).toEqual(['Ctrl', 'F']);
    expect(labels('Mod+Ctrl+F', 'macos')).toEqual(['⌘', '⌃', 'F']);
    expect(labels('Mod+Meta+K', 'macos')).toEqual(['⌘', 'K']);
    expect(keyLegendsFromChord('Mod+Ctrl+F', { platform: 'linux', legend: 'symbol' }).map((k) => k.label)).toEqual(['⎈', 'F']);
  });

  it('draws each of two modifiers that share a custom label', () => {
    const custom = keyLegendsFromChord('Ctrl+Alt+Z', { platform: 'windows', labels: { ctrl: '●', alt: '●' } });
    expect(custom.map((k) => k.label)).toEqual(['●', '●', 'Z']);
  });

  it('reads a part named like an Object.prototype member as the key, not a modifier', () => {
    expect(labels('Shift+constructor', 'windows')).toEqual(labels('Shift+x', 'windows').slice(0, -1).concat(['constructor']));
  });

  it('reads Control as the modifier it is, once and in order, under the label its key is given', () => {
    expect(labels('Mod+Control+Z', 'windows')).toEqual(['Ctrl', 'Z']);
    expect(labels('Control+Ctrl', 'windows')).toEqual(['Ctrl']);
    expect(labels('Shift+Control+Z', 'windows')).toEqual(labels('Shift+Ctrl+Z', 'windows'));
    expect(keyLegendsFromChord('Control+Z', { platform: 'windows', labels: { Control: 'Strg' } }).map((k) => k.label)).toEqual(['Strg', 'Z']);
    expect(keyLegendsFromChord('Control+Z', { platform: 'windows', labels: { ctrl: 'Strg' } }).map((k) => k.label)).toEqual(['Strg', 'Z']);
  });
});

it('keeps literal space keys distinct from chord formatting', () => {
  expect(labels('Ctrl+ +K', 'windows')).toEqual(['Ctrl', 'Space', 'K']);
  expect(labels('Mod + +', 'windows')).toEqual(['Ctrl', '+']);
  for (const key of ['\u00a0', '\u202f']) {
    const opts = { platform: 'macos', labels: { [key]: 'NBSP' } } as const;
    expect(keyLegendsFromChord(key, opts)).toEqual([{ label: 'NBSP' }]);
    expect(keyLegendsFromChord(`Alt+${key}`, opts).map((k) => k.label)).toEqual(['⌥', 'NBSP']);
  }
});

it('uses the first customized spelling of a physical modifier', () => {
  const opts = { platform: 'windows', labels: { Control: 'Strg' } } as const;
  for (const chord of ['Mod+Control+Z', 'Ctrl+Control+Z']) {
    expect(keyLegendsFromChord(chord, opts).map((k) => k.label)).toEqual(['Strg', 'Z']);
  }
  expect(keyLegendsFromChord('Control+Mod', { ...opts, labels: { ...opts.labels, mod: 'Primary' } }).map((k) => k.label)).toEqual(['Strg']);
});
