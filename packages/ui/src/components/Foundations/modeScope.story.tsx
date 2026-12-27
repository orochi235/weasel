import type { ReactElement, ReactNode } from 'react';
import { ThemeProvider, useThemeOptional } from '@weasel-js/theme/react';

/**
 * `children` in one mode of the theme in force: the nearest provider's theme, selection, tints, and palette, with
 * `mode` changed. With no provider, a bare `data-wzl-mode` scope, which the built-in theme's mode rules answer.
 */
export function ModeScope({ mode, className, children }: {
  mode: 'dark' | 'light';
  className?: string;
  children: ReactNode;
}): ReactElement {
  const ctx = useThemeOptional();
  if (!ctx) return <div data-wzl-mode={mode} className={className}>{children}</div>;
  return (
    <ThemeProvider
      theme={ctx.theme} selection={{ ...ctx.selection, mode }} tints={ctx.tints} palette={ctx.palette}
      ignoreUnknownAxes className={className}
    >
      {children}
    </ThemeProvider>
  );
}
