import { IconRegistryScope, useIconRegistry } from '@weasel-js/icons/react';
import { ThemeProvider, useResolvedColorMode, useThemeOptional } from '@weasel-js/theme/react';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import type { ReactNode, Ref } from 'react';
import type { LabMode } from '../state/types';
import { interstellarTheme } from '../theme/interstellar';

/** Props for `<LabRoot>`. */
export interface LabRootProps {
  children: ReactNode;
  /** Color mode. "auto" (default) follows prefers-color-scheme. Unread inside an app's own `ThemeProvider`,
   *  whose mode then holds. */
  mode?: LabMode;
  /** Added after `lk-root` on the same element. */
  className?: string;
  /** The `.lk-root` element. */
  ref?: Ref<HTMLDivElement>;
}

/** The element every labkit component expects above it: `.lk-root`, which
 *  carries the design tokens, the font stack, the box-sizing reset and the
 *  element defaults a lab's bare markup is styled by, plus a theme and the
 *  kit's icons where the app has not already mounted its own.
 *
 *  `<LabShell>` and `<Lab>` render this themselves. Mount it by hand around a
 *  labkit piece used on its own — a bare `<Workspace>` or `<ControlPanel>` —
 *  or those components inherit whatever the host page happens to define.
 *  Pair it with `import '@weasel-js/labkit/styles.css'`, which is what defines
 *  the rules this element scopes. */
export function LabRoot({ children, mode = 'auto', className, ref }: LabRootProps) {
  const resolved = useResolvedColorMode(mode);
  const outer = useThemeOptional();
  const appIcons = useIconRegistry();

  // Overlays portal here rather than to the themed wrapper above: `.lk-root`
  // carries the element defaults a lab's bare markup is styled by.
  const root = (
    <div
      ref={ref}
      className={className ? `lk-root ${className}` : 'lk-root'}
      data-wzl-portal-host=""
    >
      <IconRegistryScope icons={appIcons ? undefined : kitIcons}>{children}</IconRegistryScope>
    </div>
  );

  // Inside <Lab> the theme is already applied on `.lk-lab`; wrapping again
  // would only add a div.
  return outer ? (
    root
  ) : (
    <ThemeProvider theme={interstellarTheme} selection={{ mode: resolved }}>
      {root}
    </ThemeProvider>
  );
}
