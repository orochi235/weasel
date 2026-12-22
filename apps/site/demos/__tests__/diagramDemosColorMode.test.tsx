import { cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { DIAGRAM_THEMES } from '@weasel-js/diagram';
import { afterEach, expect, it } from 'vitest';
import { SiteColorModeContext } from '../../colorMode';
import { SiteThemeProvider } from '../../SiteThemeProvider';
import { useDiagramTheme } from '../diagram/shared';

afterEach(cleanup);

const under = (mode: 'light' | 'dark') => ({ children }: { children: ReactNode }) => (
  <SiteColorModeContext.Provider value={mode}>
    <SiteThemeProvider>{children}</SiteThemeProvider>
  </SiteColorModeContext.Provider>
);

it('draws the diagram demos in ink on white in light mode, and in the kit default in dark', () => {
  expect(renderHook(useDiagramTheme, { wrapper: under('light') }).result.current.theme).toBe(DIAGRAM_THEMES.paper);
  expect(renderHook(useDiagramTheme, { wrapper: under('dark') }).result.current.theme).toBeUndefined();
});
