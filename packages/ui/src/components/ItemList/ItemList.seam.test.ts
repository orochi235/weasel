import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'ItemList.module.css'), 'utf8');

it('uses vertical drop shadows only on vertical lists', () => {
  expect(css).toContain(".list:not([data-axis='x']) > .row[data-drop='before'] { box-shadow: 0 -2px");
  expect(css).toContain(".list:not([data-axis='x']) > .row[data-drop='after']  { box-shadow: 0 2px");
});

it('draws vertical drop seams inside the row in forced colors', () => {
  expect(css).toMatch(/\.row\[data-drop\]::before \{[^{}]*height: 2px;[^{}]*forced-color-adjust: none;[^{}]*background: Highlight;/);
  expect(css).toContain(".row[data-drop='before']::before { top: 0; }");
  expect(css).toContain(".row[data-drop='after']::before { bottom: 0; }");
});
