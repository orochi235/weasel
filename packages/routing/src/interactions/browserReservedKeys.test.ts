import { describe, expect, it } from 'vitest';
import { browserReservedChord } from './browserReservedKeys';

describe('browserReservedChord', () => {
  it.each(['i', 'j', 'c'])('takes Ctrl+Shift+%s, the devtools chords of Chrome on Windows and Linux', (key) => {
    expect(browserReservedChord({ kind: 'key', key, mods: { ctrl: true, shift: true } })).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key, mods: { mod: true, shift: true } })).not.toBeNull();
  });

  it.each(['j', 'k'])('takes Mod+Shift+%s, the consoles of Firefox', (key) => {
    expect(browserReservedChord({ kind: 'key', key, mods: { mod: true, shift: true } })).not.toBeNull();
  });

  it('takes Alt+F, a menu accelerator, only off a Mac, where Option+F types a character', () => {
    expect(browserReservedChord({ kind: 'key', key: 'f', mods: { alt: true } }, false)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'f', mods: { alt: true } }, true)).toBeNull();
  });

  it.each(['#', '$', '%'])('takes Cmd+Shift+3/4/5 on a Mac when written as the shifted digit %s', (key) => {
    expect(browserReservedChord({ kind: 'key', key, mods: { mod: true, shift: true } }, true)?.use).toMatch(/screenshots/);
  });

  it('leaves Alt+J and Mod+Alt+Shift+J free', () => {
    expect(browserReservedChord({ kind: 'key', key: 'j', mods: { alt: true } })).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'j', mods: { mod: true, alt: true, shift: true } })).toBeNull();
  });

  it('reads Ctrl and Meta beside mod as the matcher does, so it names the chord that fires', () => {
    // Cmd+Ctrl+Q on a Mac locks the screen, and Ctrl+Win+Q elsewhere is nothing: neither is quit.
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { mod: true, ctrl: true } }, true)?.use).toMatch(/lock screen/);
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { mod: true, meta: true } }, false)).toBeNull();
    // Ctrl+Q on a Mac is no Cmd chord; Cmd beside mod on a Mac is the one key.
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { ctrl: true } }, true)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { mod: true, meta: true } }, true)?.key).toBe('q');
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { meta: true } }, true)?.key).toBe('q');
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { mod: true, meta: 'optional' } }, false)?.key).toBe('q');
  });

  it('takes Ctrl+Escape off a Mac, the Windows Start menu, and leaves Cmd+Escape on a Mac', () => {
    expect(browserReservedChord({ kind: 'key', key: 'Escape', mods: { ctrl: true } }, false)?.use).toMatch(/Start menu/);
    expect(browserReservedChord({ kind: 'key', key: 'Escape', mods: { mod: true } }, false)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'Escape', mods: { mod: true } }, true)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'Escape', mods: { meta: true } }, true)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'Escape' }, false)).toBeNull();
  });

  it('reads a physical key code as the key it names, since either one fires the binding', () => {
    expect(browserReservedChord({ kind: 'key', key: 'ρ', code: 'KeyR', mods: { mod: true } })?.key).toBe('r');
    expect(browserReservedChord({ kind: 'key', key: 'x', code: ['Escape'], mods: { mod: true } }, false)?.key).toBe('escape');
    expect(browserReservedChord({ kind: 'key', key: 'γ', code: 'KeyG', mods: { mod: true } })).toBeNull();
  });

  it.each([
    ['к', 'r', 'Cyrillic'], ['К', 'r', 'Cyrillic'], ['т', 'n', 'Cyrillic'], ['ρ', 'r', 'Greek'], ['ς', 'w', 'Greek'],
    ['ר', 'r', 'Hebrew'], ['ך', 'l', 'Hebrew'], ['צ', 'm', 'Hebrew'], ['ق', 'r', 'Arabic'], ['ة', 'm', 'Arabic'],
  ])('reads Mod+%s as the %s key it is typed on, on a %s layout', (key, us) => {
    expect(browserReservedChord({ kind: 'key', key, mods: { mod: true } })?.key).toBe(us);
  });

  it.each(['σ', 'ς', 'Σ'])('finds the close-tab chord for Ctrl+%s', (key) => {
    expect(browserReservedChord({ kind: 'key', key, mods: { mod: true } }, false)?.key).toBe('w');
  });

  it('names reload for Mod+к', () => {
    expect(browserReservedChord({ kind: 'key', key: 'к', mods: { mod: true } })?.use).toMatch(/reload/);
  });

  it('reads the punctuation keys a non-Latin letter is typed on', () => {
    for (const key of ['х', 'ج']) {
      expect(browserReservedChord({ kind: 'key', key, mods: { mod: true } }, true)?.key).toBe('[');
    }
  });

  it('leaves a non-Latin letter on an unreserved key free, and one it does not know', () => {
    for (const key of ['п', 'γ', 'ע', 'ل', 'あ', 'é']) {
      expect(browserReservedChord({ kind: 'key', key, mods: { mod: true } })).toBeNull();
    }
  });

  it("flags Firefox's private window chord, Mod+Shift+P", () => {
    expect(browserReservedChord({ kind: 'key', key: 'p', mods: { mod: true, shift: true } }, false)?.use).toMatch(/private window/);
    expect(browserReservedChord({ kind: 'key', key: 'p', mods: { mod: true, shift: true } }, true)?.use).toMatch(/private window/);
  });

  it('reads a code in the wrong case as no key, since the key matcher compares codes exactly', () => {
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'keyr', mods: { mod: true } })).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'bracketleft', mods: { mod: true } }, true)).toBeNull();
  });

  it.each([true, false])('takes Ctrl+Tab, Ctrl+Shift+Tab and Ctrl+PageDown, the tab switcher (apple: %s)', (apple) => {
    expect(browserReservedChord({ kind: 'key', key: 'Tab', mods: { ctrl: true } }, apple)?.use).toMatch(/tab/);
    expect(browserReservedChord({ kind: 'key', key: 'Tab', mods: { ctrl: true, shift: true } }, apple)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'PageDown', mods: { ctrl: true } }, apple)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'Tab' }, apple)).toBeNull();
  });

  it('takes Mod+Tab everywhere, the tab switcher off a Mac and the app switcher on one', () => {
    expect(browserReservedChord({ kind: 'key', key: 'Tab', mods: { mod: true } }, false)?.use).toMatch(/next/);
    expect(browserReservedChord({ kind: 'key', key: 'Tab', mods: { mod: true } }, true)?.use).toMatch(/app switcher/);
  });

  it('takes the Mac-only Cmd+Alt+arrow and Ctrl+Cmd chords only on a Mac', () => {
    expect(browserReservedChord({ kind: 'key', key: 'ArrowRight', mods: { mod: true, alt: true } }, true)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'ArrowRight', mods: { mod: true, alt: true } }, false)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'f', mods: { mod: true, ctrl: true } }, true)?.use).toMatch(/full screen/);
  });

  it('takes Mod+1 to Mod+9, which select a tab', () => {
    for (const apple of [true, false]) {
      expect(browserReservedChord({ kind: 'key', key: '1', mods: { mod: true } }, apple)?.use).toMatch(/tab/);
      expect(browserReservedChord({ kind: 'key', key: 'x', code: 'Digit9', mods: { mod: true } }, apple)).not.toBeNull();
    }
    expect(browserReservedChord({ kind: 'key', key: '0', mods: { mod: true } })).toBeNull();
  });

  it('takes the history and tab chords: Alt+arrow off a Mac, Cmd+[ and Cmd+Shift+[ on one', () => {
    expect(browserReservedChord({ kind: 'key', key: 'ArrowLeft', mods: { alt: true } }, false)?.use).toMatch(/back/);
    expect(browserReservedChord({ kind: 'key', key: 'ArrowRight', mods: { alt: true } }, true)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: '[', mods: { mod: true } }, true)?.use).toMatch(/back/);
    expect(browserReservedChord({ kind: 'key', key: ']', mods: { mod: true } }, false)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: '}', mods: { mod: true, shift: true } }, true)?.use).toMatch(/tab/);
  });

  it('takes the function-key and system chords: F5, F11, F12, Alt+F4, Ctrl+Shift+Esc and Ctrl+Shift+Delete', () => {
    expect(browserReservedChord({ kind: 'key', key: 'F5' })?.use).toMatch(/reload/);
    expect(browserReservedChord({ kind: 'key', key: 'F5', mods: { ctrl: true } }, false)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'F12' })?.use).toMatch(/devtools/);
    expect(browserReservedChord({ kind: 'key', key: 'F11' }, false)?.use).toMatch(/full screen/);
    expect(browserReservedChord({ kind: 'key', key: 'F4', mods: { alt: true } }, false)?.use).toMatch(/close/);
    expect(browserReservedChord({ kind: 'key', key: 'Escape', mods: { ctrl: true, shift: true } }, false)?.use).toMatch(/Task Manager/);
    expect(browserReservedChord({ kind: 'key', key: 'Delete', mods: { ctrl: true, shift: true } }, false)?.use).toMatch(/browsing data/);
    expect(browserReservedChord({ kind: 'key', key: 'Backspace', mods: { mod: true, shift: true } }, true)?.use).toMatch(/browsing data/);
    expect(browserReservedChord({ kind: 'key', key: 'F4' }, false)).toBeNull();
  });
  it('reads a punctuation or numpad code as the key it types', () => {
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'BracketLeft', mods: { mod: true } }, true)?.use).toMatch(/back/);
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'BracketRight', mods: { mod: true, shift: true } }, true)?.use).toMatch(/tab/);
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'Numpad1', mods: { mod: true } }, false)?.use).toMatch(/tab/);
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'Numpad0', mods: { mod: true } }, false)).toBeNull();
  });

  it('takes the macOS chords the system keeps from every app: screenshots, Spotlight, window cycling and Force Quit', () => {
    for (const key of ['3', '4', '5']) {
      expect(browserReservedChord({ kind: 'key', key, mods: { mod: true, shift: true } }, true)?.use).toMatch(/screenshot/);
    }
    expect(browserReservedChord({ kind: 'key', key: '3', mods: { mod: true, shift: true } }, false)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: ' ', mods: { mod: true } }, true)?.use).toMatch(/Spotlight/);
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'Space', mods: { mod: true } }, true)?.use).toMatch(/Spotlight/);
    expect(browserReservedChord({ kind: 'key', key: '`', mods: { mod: true } }, true)?.use).toMatch(/window/);
    expect(browserReservedChord({ kind: 'key', key: 'x', code: 'Backquote', mods: { mod: true } }, true)?.use).toMatch(/window/);
    expect(browserReservedChord({ kind: 'key', key: 'Escape', mods: { mod: true, alt: true } }, true)?.use).toMatch(/Force Quit/);
  });

  it('takes the system chords around a browser: the window menu, input sources, the emoji viewer, and quit or log out', () => {
    expect(browserReservedChord({ kind: 'key', key: ' ', mods: { alt: true } }, false)?.use).toMatch(/window menu/);
    expect(browserReservedChord({ kind: 'key', key: ' ', mods: { ctrl: true } }, true)?.use).toMatch(/input source/);
    expect(browserReservedChord({ kind: 'key', key: ' ', mods: { mod: true, ctrl: true } }, true)?.use).toMatch(/emoji/);
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { mod: true, shift: true } }, true)?.use).toMatch(/log out/);
    expect(browserReservedChord({ kind: 'key', key: 'q', mods: { ctrl: true, shift: true } }, false)?.use).toMatch(/quit/);
    expect(browserReservedChord({ kind: 'key', key: ' ', mods: { alt: true } }, true)).toBeNull();
  });

  it('takes the Windows and Super key chords off a Mac, which the desktop keeps', () => {
    for (const key of ['l', 'd', 'e', 'r', 'Tab']) {
      expect(browserReservedChord({ kind: 'key', key, mods: { meta: true } }, false)?.use).toMatch(/Windows/);
    }
    expect(browserReservedChord({ kind: 'key', key: 's', mods: { meta: true, shift: true } }, false)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'ArrowLeft', mods: { meta: true, ctrl: true } }, false)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'l', mods: { meta: 'optional' } }, false)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'l', mods: { meta: true, alt: true } }, false)).toBeNull();
  });
});

it('recognizes reserved chords written with key aliases', () => {
  expect(browserReservedChord({ kind: 'key', key: 'Esc', mods: { mod: true, shift: true } }, false)?.use).toMatch(/Task Manager/);
  expect(browserReservedChord({ kind: 'key', key: 'Space', mods: { mod: true } }, true)?.use).toMatch(/Spotlight/);
});

it('reserves both directions of switching apps, windows, and tabs', () => {
  for (const [key, mods, apple] of [
    ['Tab', { ctrl: true }, false],
    ['Tab', { mod: true }, true],
    ['Tab', { alt: true }, false],
    ['`', { mod: true }, true],
  ] as const) {
    expect(browserReservedChord({ kind: 'key', key, mods }, apple)).not.toBeNull();
    expect(browserReservedChord({ kind: 'key', key, mods: { ...mods, shift: true } }, apple)).not.toBeNull();
  }
  expect(browserReservedChord({ kind: 'key', key: '~', mods: { mod: true, shift: true } }, true)).not.toBeNull();
});

describe('the macOS keyboard shortcuts on by default', () => {
  it.each([
    ['ArrowLeft', { ctrl: true }, /spaces/],
    ['ArrowRight', { ctrl: true }, /spaces/],
    ['ArrowUp', { ctrl: true }, /Mission Control/],
    ['ArrowDown', { ctrl: true }, /App Exposé/],
    ['F11', {}, /Show Desktop/],
    ...['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8'].map((key) => [key, { ctrl: true }, /focus/] as const),
    [' ', { ctrl: true }, /input source/],
    [' ', { ctrl: true, alt: true }, /input source/],
    [' ', { mod: true }, /Spotlight/],
    [' ', { mod: true, alt: true }, /Finder search/],
    ['3', { mod: true, shift: true }, /screenshot/],
    ['4', { mod: true, shift: true }, /screenshot/],
    ['5', { mod: true, shift: true }, /screenshot/],
    ['3', { mod: true, ctrl: true, shift: true }, /clipboard/],
    ['4', { mod: true, ctrl: true, shift: true }, /clipboard/],
    ['F5', { mod: true }, /VoiceOver/],
    ['F5', { mod: true, alt: true }, /accessibility/],
    ['/', { mod: true, shift: true }, /Help menu/],
    ['?', { mod: true, shift: true }, /Help menu/],
  ] as const)('takes %s with %o on a Mac', (key, mods, use) => {
    expect(browserReservedChord({ kind: 'key', key, mods }, true)?.use).toMatch(use);
  });

  it('leaves the ones off by default, and the Mac-only ones off a Mac', () => {
    expect(browserReservedChord({ kind: 'key', key: '1', mods: { ctrl: true } }, true)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'ArrowLeft', mods: { ctrl: true } }, false)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'F2', mods: { ctrl: true } }, false)).toBeNull();
    expect(browserReservedChord({ kind: 'key', key: 'F11' }, true)?.use).not.toMatch(/full screen/);
  });
});
