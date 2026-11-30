import { describe, expect, it } from 'vitest';
import { resolveTheme } from '../resolveTheme';
import { weaselTheme } from '../theme';
import { PANEL_HOOKS } from './panels';

describe('the prop-row-h hook', () => {
  it('gives the default density’s control-h-sm as its unset height', () => {
    const description = PANEL_HOOKS.find((h) => h.name === 'prop-row-h')!.description ?? '';
    expect(description).toContain(`${resolveTheme(weaselTheme)['--wzl-control-h-sm']} at the default`);
  });
});
