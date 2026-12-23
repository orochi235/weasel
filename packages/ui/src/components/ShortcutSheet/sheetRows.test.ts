import { describe, expect, it } from 'vitest';
import type { ShortcutRow } from '@weasel-js/routing';
import { rowMatches } from './sheetRows';

const UNDO: ShortcutRow = { id: 'undo', label: 'Undo', shortcuts: [{ key: 'z', mod: true }] };
const LOUPE_2: ShortcutRow = { id: 'loupe2', label: 'Zoom 200%', shortcuts: [{ key: '2', mod: true, leader: [{ label: 'Loupe', shortcut: { key: 'l', alt: true } }] }] };
const ZOOM_IN: ShortcutRow = { id: 'zoom', label: 'Zoom in', shortcuts: [{ key: '+', mod: true }] };
const SHEET: ShortcutRow = { id: 'sheet', label: 'Keyboard shortcuts', shortcuts: [{ key: ['/', '?'], shift: true }] };

describe('rowMatches', () => {
  it('reads a `+` between spaces or at the end as joining keys, not as the plus key', () => {
    expect(rowMatches(UNDO, 'Ctrl + Z', 'linux')).toBe(true);
    expect(rowMatches(UNDO, 'Ctrl+', 'linux')).toBe(true);
    expect(rowMatches(UNDO, 'Ctrl +', 'linux')).toBe(true);
  });

  it('reads a `+` in key position as the plus key', () => {
    expect(rowMatches(ZOOM_IN, 'Ctrl++', 'linux')).toBe(true);
    expect(rowMatches(ZOOM_IN, '+', 'linux')).toBe(true);
    expect(rowMatches(ZOOM_IN, 'Ctrl + +', 'linux')).toBe(true);
    expect(rowMatches(UNDO, 'Ctrl + +', 'linux')).toBe(false);
    expect(rowMatches(UNDO, 'Ctrl++', 'linux')).toBe(false);
    expect(rowMatches(UNDO, '+', 'linux')).toBe(false);
  });

  it('reads a `+` after a modifier glyph as the plus key, as a Mac chord is written', () => {
    expect(rowMatches(ZOOM_IN, '⌘+', 'macos')).toBe(true);
    expect(rowMatches(UNDO, '⌘+', 'macos')).toBe(false);
    expect(rowMatches(UNDO, '⌘ +', 'macos')).toBe(false);
  });

  it('finds a row by its leader keys together with its own', () => {
    expect(rowMatches(LOUPE_2, 'Alt+L Ctrl+2', 'linux')).toBe(true);
    expect(rowMatches(LOUPE_2, '⌥L ⌘2', 'macos')).toBe(true);
    expect(rowMatches(LOUPE_2, 'Shift+L Ctrl+2', 'linux')).toBe(false);
  });

  it('finds a row by a keymap no drawable key opens', () => {
    const row: ShortcutRow = { id: 'pin', label: 'Pin', shortcuts: [{ key: '2', leader: [{ label: 'Loupe' }] }] };
    expect(rowMatches(row, 'Loupe ▸ 2', 'linux')).toBe(true);
    expect(rowMatches(row, 'Alt+L 2', 'linux')).toBe(false);
  });

  it('finds a row by the keymap path it shows', () => {
    const lens: ShortcutRow = { id: 'lens', label: 'Zoom in', shortcuts: [{ key: '2', leader: [{ label: 'Zoom Lens', shortcut: { key: 'l', alt: true } }] }] };
    expect(rowMatches(LOUPE_2, 'Loupe ▸ 2', 'linux')).toBe(true);
    expect(rowMatches(LOUPE_2, 'loupe', 'macos')).toBe(true);
    expect(rowMatches(LOUPE_2, 'Loupe ▸ ⌘2', 'macos')).toBe(true);
    expect(rowMatches(lens, 'zoom lens ▸ 2', 'linux')).toBe(true);
    expect(rowMatches(LOUPE_2, 'Loupe ▸ 3', 'linux')).toBe(false);
  });

  it('reads a chord as keys pressed together, never one key from each of two strokes', () => {
    expect(rowMatches(LOUPE_2, 'Ctrl+L', 'linux')).toBe(false);
    expect(rowMatches(LOUPE_2, '⌘L', 'macos')).toBe(false);
    expect(rowMatches(LOUPE_2, 'Ctrl L', 'linux')).toBe(true);
    expect(rowMatches(UNDO, 'Ctrl Z', 'linux')).toBe(true);
  });

  it('finds a key by any of its spellings, not only the one drawn', () => {
    expect(rowMatches(SHEET, '?', 'linux')).toBe(true);
    expect(rowMatches(SHEET, 'Shift+?', 'linux')).toBe(true);
    expect(rowMatches(SHEET, '⇧/', 'macos')).toBe(true);
    expect(rowMatches(SHEET, '!', 'linux')).toBe(false);
  });
});
