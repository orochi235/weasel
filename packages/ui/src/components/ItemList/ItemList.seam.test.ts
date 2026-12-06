import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'ItemList.module.css'), 'utf8');
/** The box-shadow `selector`'s rule draws. */
const shadowOf = (selector: string) => {
  const escaped = selector.replace(/[.[\]()]/g, '\\$&');
  return css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{\\s*box-shadow:\\s*([^;]*);`))?.[1];
};

describe('the drop seam', () => {
  it('sits between the rows of a horizontal list, on the leading and trailing edges', () => {
    const x = ".list[data-axis='x'] > .row";
    expect(shadowOf(`${x}[data-drop='before']`)).toBe('-2px 0 0 0 var(--wzl-accent)');
    expect(shadowOf(`${x}[data-drop='after']`)).toBe('2px 0 0 0 var(--wzl-accent)');
    expect(shadowOf(`${x}[data-drop='before']:dir(rtl)`)).toBe('2px 0 0 0 var(--wzl-accent)');
    expect(shadowOf(`${x}[data-drop='after']:dir(rtl)`)).toBe('-2px 0 0 0 var(--wzl-accent)');
  });

  it('draws inside the row in a system color under forced colors, which drop shadows', () => {
    const forced = css.match(/@media \(forced-colors: active\) \{([\s\S]*?)\n\}/g)?.find((m) => m.includes('data-drop')) ?? '';
    expect(forced).toMatch(/\.row\[data-drop\]::before \{[^}]*forced-color-adjust:\s*none;[^}]*background:\s*Highlight/);
    expect(forced).toMatch(/\.row\[data-drop='before'\]::before \{ top: 0; \}/);
    expect(forced).toMatch(/\.row\[data-drop='after'\]::before \{ bottom: 0; \}/);
    expect(forced).toMatch(/\[data-axis='x'\] > \.row\[data-drop='before'\]::before \{ inset-inline-start: 0; \}/);
  });
});
