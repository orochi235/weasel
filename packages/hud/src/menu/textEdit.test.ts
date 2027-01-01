import { describe, expect, it, vi } from 'vitest';
import type { DrawCommand } from '@weasel-js/core/renderer';
import type { HudDrawCtx } from '../widget';
import type { MenuTextEntry } from '@weasel-js/menu';
import { panelCommands, OPENED_VALUES } from './panelCommands';
import { menuTokens, THEME_METRICS as m, measureBy } from './menu.fixture';
import { composeEdit, editKey, editMods, insertText, startEdit, type EditMods, type HudTextEdit } from './textEdit';

const entry: MenuTextEntry = { kind: 'text', key: 'name', label: 'Name', value: undefined, set: vi.fn() };

/** `keys` fed to an edit of `draft`, each a key or a key with modifiers. */
function run(draft: string, keys: readonly (string | [string, EditMods])[]): HudTextEdit | null {
  let edit: HudTextEdit | null = startEdit(entry, draft);
  for (const k of keys) {
    if (!edit) break;
    const [key, mods] = typeof k === 'string' ? [k, {}] : k;
    edit = editKey(edit, key, mods).edit;
  }
  return edit;
}
const shown = (e: HudTextEdit | null) => {
  const chars = Array.from(e!.draft);
  chars.splice(e!.caret, 0, '|');
  return chars.join('');
};

describe('editKey', () => {
  it('moves the caret with the arrows, Home and End, inside the text', () => {
    expect(shown(run('abc', ['ArrowLeft']))).toBe('ab|c');
    expect(shown(run('abc', ['Home', 'ArrowLeft']))).toBe('|abc');
    expect(shown(run('abc', ['Home', 'ArrowRight', 'End', 'ArrowRight']))).toBe('abc|');
    expect(shown(run('abc', [['ArrowLeft', { line: true }]]))).toBe('|abc');
  });

  it('steps and deletes a grapheme cluster at a time: a letter with its mark, a flag, an emoji sequence', () => {
    expect(shown(run('ae\u0301', ['ArrowLeft']))).toBe('a|e\u0301');
    expect(shown(run('ae\u0301', ['Backspace']))).toBe('a|');
    expect(shown(run('a🇺🇸b', ['Home', 'ArrowRight', 'ArrowRight']))).toBe('a🇺🇸|b');
    expect(shown(run('👩‍👩‍👧x', ['Home', 'Delete']))).toBe('|x');
    expect(shown(run('x👩‍👩‍👧', ['ArrowLeft', ['ArrowRight', { shift: true }]]))).toBe('x👩‍👩‍👧|');
  });

  it('puts the caret past a cluster that typing joins, so Backspace takes all of it', () => {
    expect(shown(run('́', ['Home', 'e']))).toBe('é|');
    expect(shown(run('́', ['Home', 'e', 'Backspace']))).toBe('|');
  });

  it('types and deletes at the caret', () => {
    expect(shown(run('abc', ['ArrowLeft', 'X']))).toBe('abX|c');
    expect(shown(run('abc', ['ArrowLeft', 'Backspace']))).toBe('a|c');
    expect(shown(run('abc', ['Home', 'Delete']))).toBe('|bc');
    expect(shown(run('abc', ['Home', 'Backspace', 'End', 'Delete']))).toBe('abc|');
  });

  it('selects with Shift, replaces or deletes the selection, and collapses it with a bare arrow', () => {
    const sel = run('abcd', [['ArrowLeft', { shift: true }], ['ArrowLeft', { shift: true }]])!;
    expect([sel.caret, sel.anchor]).toEqual([2, 4]);
    expect(shown(editKey(sel, 'Z').edit)).toBe('abZ|');
    expect(shown(editKey(sel, 'Backspace').edit)).toBe('ab|');
    expect(shown(editKey(sel, 'Delete').edit)).toBe('ab|');
    expect(editKey(sel, 'ArrowRight').edit).toMatchObject({ caret: 4, anchor: 4 });
    expect(editKey(sel, 'ArrowLeft').edit).toMatchObject({ caret: 2, anchor: 2 });
  });

  it('selects all on Mod+A and types nothing else under Mod', () => {
    const all = run('abc', [['a', { mod: true }]])!;
    expect([all.anchor, all.caret]).toEqual([0, 3]);
    expect(run('abc', [['z', { mod: true }]])!.draft).toBe('abc');
  });

  it('moves by a word, collapsing a selection first, and selects by a word with Shift', () => {
    const alt = { word: true };
    expect(shown(run('one two  three', [['ArrowLeft', alt]]))).toBe('one two  |three');
    expect(shown(run('one two  three', [['ArrowLeft', alt], ['ArrowLeft', alt]]))).toBe('one |two  three');
    expect(shown(run('one, two', ['Home', ['ArrowRight', alt], ['ArrowRight', alt]]))).toBe('one, two|');
    expect(shown(run('héllo wörld', ['Home', ['ArrowRight', alt]]))).toBe('héllo| wörld');
    const sel = run('ab cd ef', [['ArrowLeft', { shift: true }], ['ArrowLeft', { shift: true, word: true }]])!;
    expect([sel.caret, sel.anchor]).toEqual([6, 8]);
    expect(editKey(sel, 'ArrowLeft', alt).edit).toMatchObject({ caret: 3, anchor: 3 });
  });

  it('deletes a word back or forward, or the selection when there is one', () => {
    const alt = { word: true };
    expect(shown(run('one two  three', [['Backspace', alt]]))).toBe('one two  |');
    expect(shown(run('one two  three', [['Backspace', alt], ['Backspace', alt]]))).toBe('one |');
    expect(shown(run('one, two', ['Home', ['Delete', alt]]))).toBe('|, two');
    expect(shown(run('one, two', ['Home', ['Delete', alt], ['Delete', alt]]))).toBe('|');
    expect(shown(run('ab cd', [['ArrowLeft', { shift: true }], ['Backspace', alt]]))).toBe('ab c|');
    expect(shown(run('ab', ['Home', ['Backspace', alt]]))).toBe('|ab');
  });

  it('takes Chinese and Thai written without spaces a word at a time', () => {
    const alt = { word: true };
    expect(shown(run('我喜欢中文', [['Backspace', alt]]))).toBe('我喜欢|');
    expect(shown(run('ภาษาไทยง่าย', ['Home', ['ArrowRight', alt]]))).toBe('ภาษา|ไทยง่าย');
  });

  it('deletes to the start or end of the line, or the selection when there is one', () => {
    const line = { line: true, mod: true };
    expect(shown(run('one two', ['ArrowLeft', 'ArrowLeft', ['Backspace', line]]))).toBe('|wo');
    expect(shown(run('one two', ['Home', 'ArrowRight', ['Delete', line]]))).toBe('o|');
    expect(shown(run('ab cd', [['ArrowLeft', { shift: true }], ['Backspace', line]]))).toBe('ab c|');
  });

  it('reads Cmd by the line and Option by the word on Apple, and Ctrl by the word elsewhere', () => {
    const k = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
    expect(editMods({ ...k, metaKey: true }, true)).toEqual({ shift: false, mod: true, line: true, word: false, ctrl: false });
    expect(editMods({ ...k, altKey: true }, true)).toEqual({ shift: false, mod: false, line: false, word: true, ctrl: false });
    expect(editMods({ ...k, ctrlKey: true }, false)).toEqual({ shift: false, mod: true, word: true });
    expect(editMods({ ...k, altKey: true }, false)).toEqual({ shift: false, mod: false, word: false });
    // AltGr arrives as Ctrl+Alt and types a character.
    expect(editMods({ ...k, ctrlKey: true, altKey: true }, false)).toEqual({ shift: false });
    expect(shown(run('a', [['@', editMods({ ...k, ctrlKey: true, altKey: true }, false)]]))).toBe('a@|');
    expect(shown(run('one two', [['Backspace', editMods({ ...k, ctrlKey: true }, false)]]))).toBe('one |');
    expect(run('abc', [['a', editMods({ ...k, ctrlKey: true }, false)]])).toMatchObject({ anchor: 0, caret: 3 });
  });

  it('reads mod as the kit does: Ctrl and not Meta off Apple, Meta on Apple', () => {
    const k = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
    expect(editMods({ ...k, metaKey: true }, false)).toEqual({ shift: false, mod: false, word: false });
    expect(editMods({ ...k, ctrlKey: true }, false)).toMatchObject({ mod: true });
    expect(editMods({ ...k, metaKey: true }, true)).toMatchObject({ mod: true });
  });

  it("takes a Mac's Ctrl chords as a Mac text field does, and leaves Cmd as mod", () => {
    const k = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
    const ctrl = editMods({ ...k, ctrlKey: true }, true);
    expect(ctrl).toMatchObject({ mod: false, ctrl: true });
    expect(editMods({ ...k, ctrlKey: true, metaKey: true }, true)).toMatchObject({ mod: true, ctrl: false });
    expect(shown(run('abc', [['a', ctrl]]))).toBe('|abc');
    expect(shown(run('abc', ['Home', ['e', ctrl]]))).toBe('abc|');
    expect(shown(run('abc', [['b', ctrl]]))).toBe('ab|c');
    expect(shown(run('abc', ['Home', ['f', ctrl]]))).toBe('a|bc');
    expect(shown(run('abc', [['h', ctrl]]))).toBe('ab|');
    expect(shown(run('abc', ['Home', ['d', ctrl]]))).toBe('|bc');
    expect(shown(run('one two', ['Home', 'ArrowRight', ['k', ctrl]]))).toBe('o|');
    expect(shown(run('abc', ['Home', ['n', ctrl], ['p', ctrl]]))).toBe('|abc');
    expect(run('abc', [['a', { ...ctrl, shift: true }]])).toMatchObject({ caret: 0, anchor: 3 });
    // One it does not take is held, not typed.
    expect(shown(run('abc', [['x', ctrl]]))).toBe('abc|');
    expect(shown(run('abc', [['1', ctrl]]))).toBe('abc|');
    // Keys that are not letters keep working: Backspace and Delete by the cluster, the arrows to the line's ends.
    expect(shown(run('abc', [['Backspace', ctrl]]))).toBe('ab|');
    expect(shown(run('abc', [['ArrowLeft', ctrl]]))).toBe('|abc');
    expect(shown(run('abc', ['Home', ['ArrowRight', ctrl]]))).toBe('abc|');
  });

  it("keeps what a Mac's Ctrl+K cuts, and enters it again at the caret on Ctrl+Y", () => {
    const ctrl = editMods({ shiftKey: false, ctrlKey: true, metaKey: false, altKey: false }, true);
    const cut = run('one two', ['Home', 'ArrowRight', 'ArrowRight', 'ArrowRight', ['k', ctrl]]);
    expect(cut).toMatchObject({ draft: 'one', kill: ' two' });
    expect(shown(run('one two', ['Home', 'ArrowRight', 'ArrowRight', 'ArrowRight', ['k', ctrl], 'Home', ['y', ctrl]]))).toBe(' two|one');
    expect(shown(run('ab', [['y', ctrl]]))).toBe('ab|');
  });

  it("swaps the clusters either side of the caret on a Mac's Ctrl+T, the last two at the end of the line", () => {
    const ctrl = editMods({ shiftKey: false, ctrlKey: true, metaKey: false, altKey: false }, true);
    expect(shown(run('abc', ['ArrowLeft', ['t', ctrl]]))).toBe('acb|');
    expect(shown(run('abc', [['t', ctrl]]))).toBe('acb|');
    expect(shown(run('a😀e\u0301', ['ArrowLeft', ['t', ctrl]]))).toBe('ae\u0301😀|');
    expect(shown(run('abc', ['Home', ['t', ctrl]]))).toBe('|abc');
    expect(shown(run('a', [['t', ctrl]]))).toBe('a|');
  });

  it('holds a composition in place of the selection until it is entered', () => {
    const sel = run('abcd', [['ArrowLeft', { shift: true }], ['ArrowLeft', { shift: true }]])!;
    const composing = composeEdit(sel, 'に');
    expect(composing).toMatchObject({ draft: 'abcd', caret: 2, anchor: 4, preedit: 'に' });
    expect(composeEdit(composing, '')).not.toHaveProperty('preedit');
    const entered = insertText(composing, '日本');
    expect(shown(entered)).toBe('ab日本|');
    expect(entered).not.toHaveProperty('preedit');
  });

  it('counts a character outside the BMP as one', () => {
    expect(shown(run('a😀b', ['ArrowLeft', 'ArrowLeft', 'Backspace']))).toBe('|😀b');
  });

  it('ends on Enter with the draft and on Escape with nothing', () => {
    expect(editKey(startEdit(entry, 'x'), 'Enter')).toEqual({ edit: null, commit: 'x' });
    expect(editKey(startEdit(entry, 'x'), 'Escape')).toEqual({ edit: null });
  });
});

const ctx = {
  dims: { width: 800, height: 600 }, defaultFont: 'Inter',
  tokens: menuTokens({
    '--wzl-surface-popover': '#222', '--wzl-surface-hover': '#333', '--wzl-fg': '#eee', '--wzl-accent-soft': '#246',
    '--wzl-fg-muted': '#888', '--wzl-border': '#444', '--wzl-shadow': '#0008', '--wzl-radius-md': '6px',
  }),
  color: () => undefined,
} as never as HudDrawCtx;
const b = { x: 100, y: 50, width: 240, height: 40 };
const measure = measureBy((t: string) => Array.from(t).length * 7);
/** The commands, with every group's children in its place. */
const flat = (cmds: readonly DrawCommand[]): DrawCommand[] => cmds.flatMap((c) => (c.kind === 'group' ? flat(c.children) : [c]));
const draw = (edit: HudTextEdit) => flat(panelCommands(ctx, b, [entry], null, undefined, { ...OPENED_VALUES, editing: edit, measure }));
/** The x of the caret: the last stroke-only path, a vertical line. */
const caretX = (cmds: readonly DrawCommand[]): number => {
  const c = cmds.filter((x) => x.kind === 'path' && x.stroke && !x.fill).at(-1)!;
  return (c as { path: { coords: ArrayLike<number> } }).path.coords[0]!;
};

describe('panelCommands: a text row being typed into', () => {
  const right = b.x + b.width - m.padX - 3;

  it('puts the caret before the characters after it, and draws the selection behind the text', () => {
    const atEnd = draw(startEdit(entry, 'abcd'));
    const mid = draw({ ...startEdit(entry, 'abcd'), caret: 1, anchor: 3 });
    expect(caretX(atEnd)).toBe(right + 1);
    expect(caretX(mid)).toBe(right - 3 * 7 + 1);
    const sel = mid.find((c) => c.kind === 'path' && c.fill && JSON.stringify(c.fill).includes('#246'));
    expect(sel).toMatchObject({ path: { kind: 'rect', x: right - 3 * 7, width: 2 * 7 } });
    expect(atEnd.some((c) => JSON.stringify(c).includes('#246'))).toBe(false);
  });

  it('draws a composition where the selection was, underlined, with the caret after it', () => {
    const cmds = draw(composeEdit({ ...startEdit(entry, 'abcd'), caret: 1, anchor: 3 }, 'xyz'));
    const texts = cmds.flatMap((c) => (c.kind === 'text' ? [c.runs.map((r) => r.text).join('')] : []));
    expect(texts).toContain('axyzd');
    expect(caretX(cmds)).toBe(right - 1 * 7 + 1);
    const strokes = cmds.filter((x) => x.kind === 'path' && x.stroke && !x.fill);
    const underline = (strokes.at(-2) as { path: { coords: ArrayLike<number> } }).path.coords;
    expect([underline[0], underline[2]]).toEqual([right - 4 * 7, right - 7]);
    expect(cmds.some((c) => JSON.stringify(c).includes('#246'))).toBe(false);
  });

  it('keeps typed text longer than its row inside the value column: scrolled to the caret, and clipped', () => {
    const long = 'x'.repeat(40);
    const clipOf = (edit: HudTextEdit) => {
      const g = panelCommands(ctx, b, [entry], null, undefined, { ...OPENED_VALUES, editing: edit, measure })
        .find((c) => c.kind === 'group' && c.clip && flat(c.children).some((x) => x.kind === 'text')) as { clip: { kind: string; x: number; width: number } } | undefined;
      return g?.clip;
    };
    const atEnd = startEdit(entry, long);
    const clip = clipOf(atEnd)!;
    expect(clip.kind).toBe('rect');
    expect(clip.x).toBeGreaterThan(b.x + m.padX + 7 * Array.from(entry.label).length);
    expect(clip.x + clip.width).toBe(b.x + b.width);
    expect(caretX(draw(atEnd))).toBe(right + 1);
    const atStart = { ...atEnd, caret: 0, anchor: 0 };
    expect(caretX(draw(atStart))).toBe(clip.x + 1);
    expect(clipOf(startEdit(entry, 'ab'))).toBeDefined();
  });
});
