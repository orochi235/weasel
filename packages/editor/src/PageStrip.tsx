import { pageName } from '@weasel-js/core';
import { useMenuHost, useMenus } from '@weasel-js/routing/react';
import { PageTabs } from '@weasel-js/ui/components/PageTabs';
import { useMemo, type ReactElement } from 'react';
import {
  PAGE_COMMANDS, pageTabMenusFor, usePageCommands, usePageSetupCommand, type PageCommandIds, type PageCommandOptions,
} from './pageCommands';
import type { DocPages } from './usePages';

/** Props for {@link PageStrip}. */
export interface PageStripProps extends PageCommandOptions {
  pages: DocPages;
  className?: string;
  /** Default "Pages". */
  'aria-label'?: string;
  /** What the strip's add button does. Default adding a blank page after the shown one (`DocPages.add`). */
  onAdd?: () => void;
  /** Opens Page Setup on page `id`. Given, Page Setup… is registered and leads each tab's context menu. */
  onSetup?: (id: string) => void;
}

/**
 * A document's page tabs, under the workspace: press a tab to go to its page, double-press to rename it, drag to
 * reorder, and + to add one. Registers the page commands (`usePageCommands`) and the tab's context menu, which runs
 * them on the tab's page.
 */
export function PageStrip(props: PageStripProps): ReactElement {
  const { pages, className, 'aria-label': ariaLabel = 'Pages', onAdd, onSetup, ...commands } = props;
  const ids = commands.ids ?? PAGE_COMMANDS;
  usePageCommands(pages, commands);
  const setup = onSetup !== undefined;
  const menus = useMemo(() => pageTabMenusFor(ids, { setup }), [ids, setup]);
  useMenus(menus);
  const host = useMenuHost();
  return (
    <>
      {onSetup && <SetupCommand pages={pages} open={onSetup} ids={ids} />}
      <PageTabs
        {...(className !== undefined ? { className } : {})}
        aria-label={ariaLabel}
        pages={pages.placed}
        labelOf={pageName}
        current={pages.current}
        onSelect={pages.goTo}
        onRename={pages.rename}
        onMove={pages.move}
        onAdd={onAdd ?? (() => pages.add())}
        onTabContextMenu={(id, e) => {
          const opened = host?.open({ menu: ids.tabMenu, client: { x: e.clientX, y: e.clientY }, params: { page: id }, source: 'pointer' });
          if (opened) e.preventDefault();
        }}
      />
    </>
  );
}

/** Page Setup…, mounted only while the strip has somewhere to open it. */
function SetupCommand({ pages, open, ids }: { pages: DocPages; open: (id: string) => void; ids: PageCommandIds }): null {
  usePageSetupCommand(pages, open, ids);
  return null;
}
