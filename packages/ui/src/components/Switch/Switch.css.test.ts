import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, 'Switch.module.css'), 'utf8');

describe('Switch under forced colors', () => {
  it('outlines the focused track in a system color, since the track opts out of forced colors', () => {
    const forced = css.match(/@media \(forced-colors: active\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
    expect(forced).toMatch(/forced-color-adjust:\s*none/);
    expect(forced).toMatch(/\.switch\[data-focus-visible\] \.track \{[^}]*outline-color:\s*CanvasText/);
  });
});
