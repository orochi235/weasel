import { describe, it, expect } from 'vitest';
import { keyLegendsFromMods, keyLegendFromKey, type Platform } from './keyLegendsFromMods';
import type { ModifierKey } from '../grammar/routeGrammar';

describe('keyLegendsFromMods — platform mapping', () => {
  it('maps `mod` to ⌘ on macOS (symbol legend default)', () => {
    expect(keyLegendsFromMods([{ name: 'mod' }], { platform: 'macos' }))
      .toEqual([{ label: '⌘', modifier: true }]);
  });

  it('maps `mod` to Ctrl on Windows (text legend default)', () => {
    expect(keyLegendsFromMods([{ name: 'mod' }], { platform: 'windows' }))
      .toEqual([{ label: 'Ctrl', modifier: true }]);
  });

  it('maps `mod` to Ctrl on Linux', () => {
    expect(keyLegendsFromMods([{ name: 'mod' }], { platform: 'linux' }))
      .toEqual([{ label: 'Ctrl', modifier: true }]);
  });

  it('maps `meta` to the platform default in auto: ⌘ / ⊞ / ⊞', () => {
    expect(keyLegendsFromMods([{ name: 'meta' }], { platform: 'macos' }))   .toEqual([{ label: '⌘', modifier: true }]);
    expect(keyLegendsFromMods([{ name: 'meta' }], { platform: 'windows' })) .toEqual([{ label: '⊞', modifier: true }]);
    expect(keyLegendsFromMods([{ name: 'meta' }], { platform: 'linux' }))   .toEqual([{ label: '⊞', name: 'Super', modifier: true }]);
  });

  it('names a symbol only where the platform calls the key something else', () => {
    const symbol = (key: string, platform: 'macos' | 'windows' | 'linux') => keyLegendFromKey(key, { platform, legend: 'symbol' });
    for (const platform of ['windows', 'linux'] as const) {
      expect(symbol('Delete', platform)).toEqual({ label: '⌦', name: 'Delete' });
      expect(symbol('Enter', platform)).toEqual({ label: '↵', name: 'Enter' });
    }
    expect(symbol('Delete', 'macos')).toEqual({ label: '⌦' });
    expect(symbol('Enter', 'macos')).toEqual({ label: '↵' });
    expect(symbol('Meta', 'windows')).toEqual({ label: '⊞', modifier: true });
  });

  it('gives a label of the caller\'s own no platform name', () => {
    expect(keyLegendsFromMods([{ name: 'meta' }], { platform: 'linux', labels: { meta: '⊞' } })).toEqual([{ label: '⊞', modifier: true }]);
    expect(keyLegendFromKey('Delete', { platform: 'linux', labels: { Delete: '⌦' } })).toEqual({ label: '⌦' });
  });

  it('maps `meta` to text spellings only when legend: "text" is forced', () => {
    expect(keyLegendsFromMods([{ name: 'meta' }], { platform: 'macos',   legend: 'text' })).toEqual([{ label: 'Cmd', modifier: true }]);
    expect(keyLegendsFromMods([{ name: 'meta' }], { platform: 'windows', legend: 'text' })).toEqual([{ label: 'Win', modifier: true }]);
    expect(keyLegendsFromMods([{ name: 'meta' }], { platform: 'linux',   legend: 'text' })).toEqual([{ label: 'Super', modifier: true }]);
  });

  it('maps `alt` to ⌥ on Mac, Alt elsewhere', () => {
    expect(keyLegendsFromMods([{ name: 'alt' }], { platform: 'macos' }))   .toEqual([{ label: '⌥', modifier: true }]);
    expect(keyLegendsFromMods([{ name: 'alt' }], { platform: 'windows' })) .toEqual([{ label: 'Alt', modifier: true }]);
    expect(keyLegendsFromMods([{ name: 'alt' }], { platform: 'linux' }))   .toEqual([{ label: 'Alt', modifier: true }]);
  });

  it('maps `ctrl` to ⌃ on Mac, Ctrl elsewhere', () => {
    expect(keyLegendsFromMods([{ name: 'ctrl' }], { platform: 'macos' })).toEqual([{ label: '⌃', modifier: true }]);
    expect(keyLegendsFromMods([{ name: 'ctrl' }], { platform: 'windows' })).toEqual([{ label: 'Ctrl', modifier: true }]);
  });

  it('maps `shift` to ⇧ on every platform (symbol mode is universal)', () => {
    for (const p of ['macos', 'windows', 'linux'] as const) {
      expect(keyLegendsFromMods([{ name: 'shift' }], { platform: p, legend: 'symbol' }))
        .toEqual([{ label: '⇧', modifier: true }]);
    }
  });
});

describe('keyLegendsFromMods — legend override', () => {
  it('honors legend: "text" on macOS (Cmd / Option / Control / Shift)', () => {
    expect(keyLegendsFromMods([{ name: 'mod' }, { name: 'alt' }, { name: 'ctrl' }, { name: 'shift' }], { platform: 'macos', legend: 'text' }))
      .toEqual([{ label: 'Cmd', modifier: true }, { label: 'Option', modifier: true }, { label: 'Control', modifier: true }, { label: 'Shift', modifier: true }]);
  });

  it('honors legend: "symbol" off macOS with the ISO/IEC 9995-7 symbols', () => {
    for (const platform of ['windows', 'linux'] as const) {
      expect(keyLegendsFromMods(['mod', 'ctrl', 'alt', 'shift', 'meta'].map((name) => ({ name: name as ModifierKey })), { platform, legend: 'symbol' }))
        .toEqual(['⎈', '⎈', '⎇', '⇧', '⊞'].map((label) => ({ label, modifier: true, ...(label === '⊞' && platform === 'linux' && { name: 'Super' }) })));
      expect(['Escape', 'Enter', 'Tab', 'Space', 'Backspace', 'Delete', 'ContextMenu'].map((k) => keyLegendFromKey(k, { platform, legend: 'symbol' }).label))
        .toEqual(['⎋', '↵', '⇥', '␣', '⟵', '⌦', '▤']);
    }
  });

  it('explicit legend: "auto" matches the default behavior', () => {
    for (const p of ['macos', 'windows', 'linux'] as const) {
      const auto = keyLegendsFromMods([{ name: 'mod' }], { platform: p, legend: 'auto' });
      const def = keyLegendsFromMods([{ name: 'mod' }], { platform: p });
      expect(auto).toEqual(def);
    }
  });
});

describe('keyLegendsFromMods — optional flag', () => {
  it('forwards the `optional` flag onto the KeySpec', () => {
    const out = keyLegendsFromMods([{ name: 'mod' }, { name: 'shift', optional: true }], { platform: 'macos' });
    expect(out).toEqual([{ label: '⌘', modifier: true }, { label: '⇧', optional: true, modifier: true }]);
  });

  it('omits the `optional` field on required modifiers (clean KeySpec shape)', () => {
    const out = keyLegendsFromMods([{ name: 'mod' }], { platform: 'macos' });
    expect(out[0]).not.toHaveProperty('optional');
  });
});

describe('keyLegendsFromMods — order + length', () => {
  it('preserves input order', () => {
    const out = keyLegendsFromMods(
      [{ name: 'shift' }, { name: 'mod' }, { name: 'alt' }],
      { platform: 'macos' },
    );
    expect(out.map((k) => k.label)).toEqual(['⇧', '⌘', '⌥']);
  });

  it('returns an empty array on empty input', () => {
    expect(keyLegendsFromMods([], { platform: 'macos' })).toEqual([]);
  });
});

describe('keyLegendsFromMods — platform detection (smoke)', () => {
  it('uses detected platform when no override is passed', () => {
    // We don't assert which platform is detected (vitest's jsdom UA could be
    // anything) — only that the call returns a non-empty result and the
    // label is one of the expected `mod` glyphs.
    const [{ label }] = keyLegendsFromMods([{ name: 'mod' }]) as [{ label: string }];
    expect(['⌘', 'Ctrl']).toContain(label);
  });
});

// Type-level smoke: `Platform` should be the canonical union.
const _platforms: Platform[] = ['macos', 'windows', 'linux'];
void _platforms;

describe('keyLegendFromKey — named keys', () => {
  it('renders Escape as ⎋ on macOS, Esc on Windows / Linux', () => {
    expect(keyLegendFromKey('Escape', { platform: 'macos' })).toEqual({ label: '⎋' });
    expect(keyLegendFromKey('Escape', { platform: 'windows' })).toEqual({ label: 'Esc' });
    expect(keyLegendFromKey('Escape', { platform: 'linux' })).toEqual({ label: 'Esc' });
  });

  it('renders Enter as ↵ on macOS, Enter on Windows / Linux', () => {
    expect(keyLegendFromKey('Enter', { platform: 'macos' })).toEqual({ label: '↵' });
    expect(keyLegendFromKey('Enter', { platform: 'windows' })).toEqual({ label: 'Enter' });
  });

  it('renders Tab / Space / Backspace / Delete with the same convention', () => {
    expect(keyLegendFromKey('Tab', { platform: 'macos' })).toEqual({ label: '⇥' });
    expect(keyLegendFromKey('Tab', { platform: 'windows' })).toEqual({ label: 'Tab' });
    expect(keyLegendFromKey('Backspace', { platform: 'macos' })).toEqual({ label: '⌫' });
    expect(keyLegendFromKey('Backspace', { platform: 'windows' })).toEqual({ label: 'Backspace' });
    expect(keyLegendFromKey(' ', { platform: 'macos' })).toEqual({ label: '␣' });
    expect(keyLegendFromKey(' ', { platform: 'windows' })).toEqual({ label: 'Space' });
  });

  it('renders arrows as their Unicode glyphs on every platform', () => {
    expect(keyLegendFromKey('ArrowUp', { platform: 'macos' })).toEqual({ label: '↑' });
    expect(keyLegendFromKey('ArrowUp', { platform: 'windows' })).toEqual({ label: '↑' });
  });

  it('uppercases single-character keys (so `"a"` reads as `A`)', () => {
    expect(keyLegendFromKey('a', { platform: 'macos' })).toEqual({ label: 'A' });
    expect(keyLegendFromKey('k', { platform: 'windows' })).toEqual({ label: 'K' });
  });

  it('uppercases one character spelled with a combining mark, as its precomposed form', () => {
    expect(keyLegendFromKey('e\u0301', { platform: 'macos' }).label.normalize('NFC')).toBe('É');
  });

  it('passes unknown multi-character keys through unchanged', () => {
    expect(keyLegendFromKey('F1', { platform: 'macos' })).toEqual({ label: 'F1' });
    expect(keyLegendFromKey('NumLock', { platform: 'windows' })).toEqual({ label: 'NumLock' });
    expect(keyLegendFromKey('constructor', { platform: 'macos', labels: {} })).toEqual({ label: 'constructor' });
  });

  it('forwards the optional flag', () => {
    expect(keyLegendFromKey('Escape', { platform: 'macos', optional: true }))
      .toEqual({ label: '⎋', optional: true });
  });

  it('honors legend: "text" to force-text-mode on macOS', () => {
    expect(keyLegendFromKey('Escape', { platform: 'macos', legend: 'text' })).toEqual({ label: 'Esc' });
    expect(keyLegendFromKey('Enter', { platform: 'macos', legend: 'text' })).toEqual({ label: 'Return' });
  });

  it('explicit legend: "auto" matches default behavior on Escape', () => {
    expect(keyLegendFromKey('Escape', { platform: 'macos', legend: 'auto' })).toEqual({ label: '⎋' });
    expect(keyLegendFromKey('Escape', { platform: 'windows', legend: 'auto' })).toEqual({ label: 'Esc' });
  });

  it('renders ContextMenu as ▤ on Windows/Linux in auto, plain Menu on macOS', () => {
    expect(keyLegendFromKey('ContextMenu', { platform: 'macos' })).toEqual({ label: 'Menu' });
    expect(keyLegendFromKey('ContextMenu', { platform: 'windows' })).toEqual({ label: '▤' });
    expect(keyLegendFromKey('ContextMenu', { platform: 'linux' })).toEqual({ label: '▤' });
    // text mode collapses every platform to "Menu".
    expect(keyLegendFromKey('ContextMenu', { platform: 'windows', legend: 'text' })).toEqual({ label: 'Menu' });
  });
});

describe('navigation keys', () => {
  const keys = ['Home', 'End', 'PageUp', 'PageDown', 'PrintScreen', 'Insert', 'ScrollLock', 'Pause'];
  const labels = (platform: Platform, legend: 'auto' | 'symbol' | 'text') =>
    keys.map((k) => keyLegendFromKey(k, { platform, legend }).label);

  it('draws their symbols in symbol mode on every platform', () => {
    for (const p of ['macos', 'windows', 'linux'] as const) {
      expect(labels(p, 'symbol')).toEqual(['↖', '↘', '⇞', '⇟', '⎙', '⎀', '⇳', '⎉']);
    }
  });

  it('shows the printed text by default, on every platform', () => {
    for (const p of ['macos', 'windows', 'linux'] as const) {
      expect(labels(p, 'auto')).toEqual(['Home', 'End', 'PgUp', 'PgDn', 'PrtSc', 'Ins', 'ScrLk', 'Pause']);
    }
  });
});

describe('backspace off macOS', () => {
  it('is a long left arrow in symbol mode', () => {
    for (const platform of ['windows', 'linux'] as const) {
      expect(keyLegendFromKey('Backspace', { platform, legend: 'symbol' }).label).toBe('⟵');
    }
    expect(keyLegendFromKey('Backspace', { platform: 'macos', legend: 'symbol' }).label).toBe('⌫');
  });
});

describe('labels', () => {
  it('replaces a modifier\'s label by its logical name, and a key\'s by its KeyboardEvent.key', () => {
    const labels = { mod: 'Strg', Escape: 'Esc!', Home: 'Pos1' };
    expect(keyLegendsFromMods([{ name: 'mod' }, { name: 'shift' }], { platform: 'windows', labels }))
      .toEqual([{ label: 'Strg', modifier: true }, { label: '⇧', modifier: true }]);
    expect(keyLegendFromKey('Escape', { platform: 'macos', labels }).label).toBe('Esc!');
    expect(keyLegendFromKey('Home', { platform: 'linux', legend: 'symbol', labels }).label).toBe('Pos1');
  });

  it('reaches a letter key whichever case it is named in', () => {
    expect(keyLegendFromKey('z', { labels: { Z: 'Y' } }).label).toBe('Y');
    expect(keyLegendFromKey('z', { labels: { z: 'y' } }).label).toBe('y');
    expect(keyLegendFromKey('Z', { labels: { z: 'Я' } }).label).toBe('Я');
  });

  it('marks a relabeled modifier as a modifier, whatever its label', () => {
    expect(keyLegendFromKey('Shift', { platform: 'windows', labels: { Shift: 'Maj' } })).toEqual({ label: 'Maj', modifier: true });
  });

  it('keeps an optional key optional', () => {
    expect(keyLegendsFromMods([{ name: 'shift', optional: true }], { labels: { shift: 'Umschalt' } }))
      .toEqual([{ label: 'Umschalt', optional: true, modifier: true }]);
  });
});

describe('keyLegendFromKey — modifier keys and aliases', () => {
  it('prints a modifier key as keyLegendsFromMods prints its modifier', () => {
    expect(['Meta', 'Alt', 'Control', 'Shift'].map((k) => keyLegendFromKey(k, { platform: 'macos' }).label))
      .toEqual(['⌘', '⌥', '⌃', '⇧']);
    expect(keyLegendFromKey('Meta', { platform: 'windows' })).toEqual({ label: '⊞', modifier: true });
    expect(keyLegendFromKey('Alt', { platform: 'macos', optional: true })).toEqual({ label: '⌥', optional: true, modifier: true });
  });

  it('reads Esc and Space in any case, as the matcher does', () => {
    expect(keyLegendFromKey('Esc', { platform: 'macos' })).toEqual({ label: '⎋' });
    expect(keyLegendFromKey('space', { platform: 'macos' })).toEqual({ label: '␣' });
    expect(keyLegendFromKey('SPACE', { platform: 'windows' })).toEqual({ label: 'Space' });
  });

  it('prints a letter whose capital is two characters as it is', () => {
    expect(keyLegendFromKey('ß').label).toBe('ß');
  });

  it('reads every named key in any case, as the matcher does', () => {
    expect(keyLegendFromKey('enter', { platform: 'macos' })).toEqual({ label: '↵' });
    expect(keyLegendFromKey('arrowup', { platform: 'windows' })).toEqual({ label: '↑' });
    expect(keyLegendFromKey('shift', { platform: 'macos' })).toEqual({ label: '⇧', modifier: true });
    expect(keyLegendFromKey('home', { platform: 'linux', labels: { Home: 'Pos1' } })).toEqual({ label: 'Pos1' });
  });
});
