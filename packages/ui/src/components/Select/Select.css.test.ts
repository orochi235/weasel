import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The weasel-ui project's CSS-module proxy answers to any class, so these read the stylesheets themselves.
const here = dirname(fileURLToPath(import.meta.url));
const sheet = (name: string) => readFileSync(resolve(here, name), 'utf8');

/** The declarations of the rule whose selector list is exactly `selector`. */
function rule(css: string, selector: string): string {
  const at = css.search(new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{`, 'm'));
  if (at < 0) throw new Error(`no rule for ${selector}`);
  const open = css.indexOf('{', at + 1);
  return css.slice(open + 1, css.indexOf('}', open));
}

describe('Select stylesheets', () => {
  it("draws a row's body and note from the listbox sheet ComboBox shares", () => {
    const select = sheet('Select.module.css');
    expect(rule(select, '.optionBody')).toMatch(/^\s*composes: optionBody from '\.\/listbox\.module\.css';\s*$/);
    expect(rule(select, '.note')).toMatch(/^\s*composes: note from '\.\/listbox\.module\.css';\s*$/);
    const listbox = sheet('listbox.module.css');
    expect(rule(listbox, '.optionBody')).toContain('min-width: 0');
    expect(rule(listbox, '.note')).toContain('display: block');
  });

  it("lets a bare select's padding and fill hooks reach its trigger", () => {
    const bare = rule(sheet('Select.module.css'), '.bare .trigger');
    expect(bare).toMatch(/padding: var\(--wzl-select-pad, 0\)/);
    expect(bare).toMatch(/--_frame-bg: var\(--wzl-select-bg, transparent\)/);
    expect(bare).not.toMatch(/^\s*(padding: 0|background: transparent);/m);
  });

  it("lines a described row's label up with the edge an end or centered list sets its rows on", () => {
    const select = sheet('Select.module.css');
    expect(rule(select, ".popover[data-align='end'] .optionBody")).toContain('align-items: flex-end');
    expect(rule(select, ".popover[data-align='center'] .optionBody")).toContain('align-items: center');
  });

  it('holds the list inside the window, its label column free to shrink to an ellipsis', () => {
    expect(rule(sheet('Select.module.css'), '.popover')).toMatch(/max-inline-size: calc\(100vw - 24px\)/);
    expect(rule(sheet('listbox.module.css'), '.list:has(.optionIcon)')).toContain('grid-template-columns: auto auto minmax(0, 1fr)');
  });

  it("holds a list that takes its trigger's width inside the window too", () => {
    expect(rule(sheet('Select.module.css'), '.popover:not([data-align])')).toContain('min-width: min(var(--trigger-width), calc(100vw - 24px))');
  });

  it.each([
    ['listbox.module.css', '.option[data-focused]'],
    ['../CommandPalette/CommandPalette.module.css', '.rowActive'],
  ])('draws %s\'s highlighted row in the system highlight under forced colors', (file, selector) => {
    const css = sheet(file);
    const media = css.slice(css.indexOf('@media (forced-colors: active)'));
    expect(media.length).toBeLessThan(css.length);
    const body = rule(media, selector);
    expect(body).toContain('background: Highlight');
    expect(body).toContain('color: HighlightText');
    expect(body).toContain('--wzl-fg-subtle: HighlightText');
  });
});
