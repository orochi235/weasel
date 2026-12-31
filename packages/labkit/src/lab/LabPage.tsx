import { isDev } from '@weasel-js/react';
import { type ColorList, declaredAxisChoice, type Theme } from '@weasel-js/theme';
import { ThemeProvider, useResolvedColorMode } from '@weasel-js/theme/react';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { type CSSProperties, type ReactNode, useState } from 'react';
import { AnnotationOptions } from '../annotations/controls/AnnotationOptions';
import { LabFooterRegion } from '../chrome/LabChrome';
import type { LabDensity, LabMode } from '../state/types';
import { interstellarTheme } from '../theme/interstellar';
import { useLabBar } from './LabHeader';
import { LabPalette } from './LabPalette';
import { LabPanes } from './LabPanes';
import { LabShell } from './LabShell';
import { LabShortcutSheet } from './LabShortcutSheet';
import { LabSurface } from './LabSurface';
import type { LabChromeAll } from './labChromeAll';
import type { LabBaseProps } from './labProps';
import { nebulaStyle } from './nebula';
import {
  createPanelHostRegistry,
  createShownPanels,
  PanelHostContext,
  ShownPanelsContext,
} from './panelHost';
import { labClassName, type useLabPresentation } from './presentation';
import { StaleNotice } from './StaleNotice';
import { UnreadableRecords } from './UnreadableRecords';

/** The selection a lab themes itself at, less any axis its theme does not declare. */
function labSelection(theme: Theme, mode: string, density: LabDensity | undefined) {
  return declaredAxisChoice(theme, { mode, density: density ?? 'comfortable' });
}

/** A lab's theme at its color mode, wearing the `nebula` backdrop where it has one. */
export function LabTheme({
  theme,
  mode,
  density,
  nebula,
  bg = null,
  className,
  children,
}: {
  theme: Theme;
  mode: LabMode;
  density: LabDensity | undefined;
  nebula?: ColorList;
  /** The color a presenting lab paints behind its trial. */
  bg?: string | null;
  className: string;
  children: ReactNode;
}) {
  const resolvedMode = useResolvedColorMode(mode);
  const style = nebulaStyle(nebula, theme, resolvedMode, density ?? 'comfortable');
  return (
    <ThemeProvider
      theme={theme}
      selection={labSelection(theme, resolvedMode, density)}
      className={className}
      style={bg === null ? style : ({ ...style, ['--lk-lab-bg' as string]: bg } as CSSProperties)}
    >
      {children}
    </ThemeProvider>
  );
}

/** Props for `LabPage`: `<Lab>`'s props for how its page looks, and what the runtime decided. */
export type LabPageProps = Pick<
  LabBaseProps,
  | 'density'
  | 'theme'
  | 'nebula'
  | 'title'
  | 'pages'
  | 'path'
  | 'footer'
  | 'header'
  | 'menus'
  | 'menuBar'
  | 'zoom'
  | 'shortcuts'
> & {
  /** The store's color mode. */
  mode: LabMode;
  presentation: ReturnType<typeof useLabPresentation>;
  chromeAll: LabChromeAll;
  /** Whether the lab offers to add a trial. */
  addTrial: boolean;
  /** A lab with no instruments: no zoom, and its children are its body rather than part of its header. */
  trialless: boolean;
  /** `<Lab>`'s children, which a lab with trials puts in its header. */
  barChildren: ReactNode;
  bodyRef: (el: HTMLDivElement | null) => void;
  children: ReactNode;
};

/** A running lab's page: themed, framed by the shell with its menu bar, header and footer, around `children`. */
export function LabPage({
  density,
  theme = interstellarTheme,
  nebula,
  title,
  pages,
  path,
  footer,
  header = true,
  menus,
  menuBar = true,
  zoom = true,
  shortcuts = true,
  mode,
  presentation,
  chromeAll,
  addTrial,
  trialless,
  barChildren,
  bodyRef,
  children,
}: LabPageProps) {
  // A lab presenting from mount leaves its panes out until that first presentation ends (see LabContent's `panes`),
  // then keeps them: a later enter and exit must keep every trial's canvas, which a pane arriving would remount.
  const [leftEmbed, setLeftEmbed] = useState(false);
  if (presentation.embed && !presentation.active && !leftEmbed) setLeftEmbed(true);
  const bar = useLabBar({
    header,
    menuBar,
    presenting: presentation.active,
    menus,
    zoom: zoom && !trialless,
    children: trialless ? undefined : barChildren,
    addTrial,
    contributions: chromeAll.all,
    shortcuts,
  });
  return (
    <LabTheme
      theme={theme}
      mode={mode}
      density={density}
      nebula={nebula}
      bg={presentation.bg}
      className={labClassName(presentation)}
    >
      <LabShell
        title={title ?? 'Labkit'}
        bar={header}
        menuBar={bar.menuBar}
        mode={mode}
        {...(pages ? { pages } : {})}
        {...(path !== undefined ? { path } : {})}
        footer={labFooter(footer, chromeAll)}
        header={bar.header}
      >
        <LabContent
          chromeAll={chromeAll}
          shortcuts={shortcuts && !presentation.active}
          editingMenus={!presentation.active}
          bodyRef={bodyRef}
          panes={!presentation.embed || leftEmbed}
          // A still is a picture being taken, with nobody there to answer.
          staleNotice={isDev() && presentation.still === null}
        >
          {children}
        </LabContent>
      </LabShell>
    </LabTheme>
  );
}

/** The lab's footer: the `footer` prop, then any footer contributions. */
function labFooter(footer: ReactNode, chromeAll: LabChromeAll): ReactNode {
  return (
    <>
      {footer}
      <LabFooterRegion contributions={chromeAll.all} />
    </>
  );
}

/** The lab's page body: its notices and shortcut sheet, then its surface, holding the options palette and the
 *  contributed palette beside `children`, in the lab's sidebar and aside panes unless `panes` is false. */
function LabContent({
  chromeAll,
  shortcuts,
  editingMenus,
  bodyRef,
  panes,
  staleNotice,
  children,
}: {
  chromeAll: LabChromeAll;
  shortcuts: boolean;
  editingMenus: boolean;
  bodyRef: (el: HTMLDivElement | null) => void;
  /** False for a lab presenting from mount, until that presentation first ends. A split mounts its content only
   *  once a ResizeObserver has measured it, so the trial of such a lab would arrive mid-delivery and take the boxes
   *  of the splits above it away. Leaving the presentation through `usePresentation().exit()` turns them on, moving
   *  the trials under the splits once; after that they stay on. */
  panes: boolean;
  /** Whether an edit the dev server cannot put in place is offered as a reload rather than made as one. */
  staleNotice: boolean;
  children: ReactNode;
}) {
  // One registry for the lab's lifetime: a panel host is a DOM node the workspace owns and the
  // trial portals into, so it must outlive both ends of a dock/undock without being rebuilt.
  const [panelHosts] = useState(createPanelHostRegistry);
  const [shownPanels] = useState(createShownPanels);
  return (
    <>
      <UnreadableRecords />
      {staleNotice && <StaleNotice />}
      {/* Inside the lab's root, so the menu portals into it and wears its theme. */}
      {editingMenus && <ContextMenuHost />}
      {shortcuts && <LabShortcutSheet tools={chromeAll.tools} />}
      <PanelHostContext.Provider value={panelHosts}>
        <ShownPanelsContext.Provider value={shownPanels}>
          <LabSurface bodyRef={bodyRef} contributions={chromeAll.all}>
            <AnnotationOptions tools={chromeAll.tools} />
            {panes ? (
              <LabPanes contributions={chromeAll.all}>
                <LabPalette contributions={chromeAll.all} />
                {children}
              </LabPanes>
            ) : (
              <>
                <LabPalette contributions={chromeAll.all} />
                {children}
              </>
            )}
          </LabSurface>
        </ShownPanelsContext.Provider>
      </PanelHostContext.Provider>
    </>
  );
}
