import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createScene, pagesOf } from '@weasel-js/core';
import { ActionsProvider } from '@weasel-js/routing/react';
import { pref } from '@weasel-js/prefs';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { loadDoc, DOC_KEY } from './docPersistence';
import type { WeaselDrawData, WeaselDrawLayer, WeaselDrawPose } from './drawDocument';
import { FILE_NEW_MENU, useFileCommands } from './fileCommands';
import { isPaperKey, paperOptions, paperSize } from '@weasel-js/editor';
import { PAPER_SIZES } from './paperSizes';
import { openSvgText } from './openSvg';
import { LEGACY_DRAW_NS } from './svgLegacy';
import { drawScene } from './testScenes';

const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [{ id: 'default' }] });

function FileCommands() {
  useFileCommands({
    scene, filename: '', paperSize: 'letter', page: null,
    setFilename: vi.fn(), showFirstPage: vi.fn(), leaveMode: vi.fn(),
  });
  return null;
}

const NEW_BAR = pref.group('', { new: FILE_NEW_MENU }, { as: 'bar' });

describe('paper sizes', () => {
  it('labels the New menu from the table the document properties read', () => {
    render(<ActionsProvider><FileCommands /><PrefsBar schema={NEW_BAR} /></ActionsProvider>);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /New/ })); });
    const menu = screen.getAllByRole('menuitem').map((el) => el.textContent);
    expect(menu).toEqual(PAPER_SIZES.map((s) => s.label));
    expect(paperOptions(PAPER_SIZES).map((o) => o.label)).toEqual(menu);
  });

  it('offers Letter, A4 and Legal of the editor’s papers', () => {
    expect(PAPER_SIZES.map((p) => p.key)).toEqual(['letter', 'a4', 'legal']);
    expect(isPaperKey('legal', PAPER_SIZES)).toBe(true);
    expect(isPaperKey('tabloid', PAPER_SIZES)).toBe(false);
  });

  it.each(PAPER_SIZES.map((s) => s.key))('reads %s back from a saved document and an SVG', (key) => {
    localStorage.setItem(DOC_KEY, JSON.stringify({ paperSize: key }));
    expect(loadDoc().paperSize).toBe(key);
    localStorage.removeItem(DOC_KEY);
    const opened = drawScene([{ id: 'page-1', width: 10, height: 10 }]);
    openSvgText(opened, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wd="${LEGACY_DRAW_NS}" wd:paperSize="${key}"/>`, 'a.svg');
    expect(pagesOf(opened)?.pages).toEqual([{ id: 'page-1', ...paperSize(key) }]);
  });
});
