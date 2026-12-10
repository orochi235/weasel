import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CONTROL_HOOKS } from './controls';

const ui = resolve(dirname(fileURLToPath(import.meta.url)), '../../../ui/src/components');
const stylesheet = (path: string) => readFileSync(resolve(ui, path), 'utf8');
const hook = (name: string) => CONTROL_HOOKS.find((h) => h.name === name)!;

/** `name`'s declared value in the first block of `css` that declares it. */
const declared = (css: string, name: string) => new RegExp(`${name}:\\s*([^;]+);`).exec(css)![1]!.trim();

describe('the tree-indent hook', () => {
  it('lists the indent a default Tree draws as its unset value', () => {
    const css = stylesheet('Tree/Tree.module.css');
    const mark = declared(css, '--tree-mark');
    const gutter = declared(css, '--tree-gutter').replace('var(--tree-mark)', mark);
    expect(css).toContain('var(--wzl-tree-indent, var(--tree-gutter))');
    expect(hook('tree-indent').value).toBe(gutter);
  });
});

describe('the button-gloss hook', () => {
  it('names the theme gloss the sheen\'s opacity is multiplied by', () => {
    expect(stylesheet('Button/Button.module.css')).toContain('opacity: calc(var(--wzl-button-gloss, 1) * var(--wzl-gloss))');
    expect(hook('button-gloss').description).toContain('times the theme’s --wzl-gloss');
  });
});

describe('the select-border hook', () => {
  it('lists the field border a boxed trigger falls back to as its unset value', () => {
    expect(stylesheet('Select/Select.module.css')).toContain('--_frame-border: var(--wzl-select-border);');
    expect(stylesheet('Field/Field.module.css')).toContain(`border: var(--_frame-border, ${hook('select-border').value});`);
  });
});

describe('the cut-color hook', () => {
  it('says the line takes the accent in a drag, which the hook does not reach', () => {
    expect(stylesheet('ItemList/CutBar.module.css')).toMatch(/\.cut\[data-dragging\] \.line \{\s*background: var\(--wzl-accent\);/);
    expect(hook('cut-color').description).toContain('In a drag the line takes --wzl-accent');
  });
});
