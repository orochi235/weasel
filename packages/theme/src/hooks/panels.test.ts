import { describe, expect, it } from 'vitest';
import { resolveTheme } from '../model/resolveTheme';
import { weaselTheme } from '../model/theme';
import { fallbacksOf, stylesheet } from './hookReads.fixture';
import { PANEL_HOOKS } from './panels';

describe('the prop-row-h hook', () => {
  it('gives the default density’s control-h-sm as its unset height', () => {
    const description = PANEL_HOOKS.find((h) => h.name === 'prop-row-h')!.description ?? '';
    expect(description).toContain(`${resolveTheme(weaselTheme)['--wzl-control-h-sm']} at the default`);
  });
});

describe('the params-label-tracking hook', () => {
  it('names the tracking a stanced PropertyPanel’s title falls back to', () => {
    const { description } = PANEL_HOOKS.find((h) => h.name === 'params-label-tracking')!;
    expect(fallbacksOf(stylesheet('Properties/panel/PropertyPanel.stance.css'), 'params-label-tracking')).toEqual(['var(--wzl-tracking-wide)']);
    expect(description).toContain('a stanced PropertyPanel’s title take --wzl-tracking-wide');
  });
});
