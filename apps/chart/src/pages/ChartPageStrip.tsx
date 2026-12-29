import { pageName } from '@weasel-js/core';
import { PageStrip } from '@weasel-js/editor';
import { useCallback, useState, type ReactElement } from 'react';
import { diagramTypeOf, type DiagramTheme } from '@weasel-js/diagram';
import { PAGE_TEMPLATES } from '@weasel-js/diagram-formats';
import { getOwn } from '@weasel-js/registry';
import type { ChartScene } from '../chartDocument';
import { addChartPage, AddPageDialog } from './AddPageDialog';
import { PageSetupDialog } from './PageSetupDialog';
import { CHART_PAGE_COMMANDS, type ChartPages } from './useChartPages';

/** The page tabs under the canvas, their context menu, the Page menu's commands, Page Setup, and Add Page: the tabs' add
 *  button adds a page of the chart's own type, and Page › Add Page… a page of any kind. */
export function ChartPageStrip({ scene, pages, theme }: { scene: ChartScene; pages: ChartPages; theme: DiagramTheme }): ReactElement {
  const [setupFor, setSetupFor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const openAdd = useCallback(() => setAdding(true), []);
  const index = pages.placed.findIndex((p) => p.id === setupFor);
  const setupPage = pages.placed[index];
  // A page that goes while Page Setup is open closes it for good, so its coming back (a redo) doesn't reopen it.
  if (setupFor !== null && setupPage === undefined) setSetupFor(null);

  return (
    <>
      <PageStrip
        className="wc-pages"
        pages={pages}
        ids={CHART_PAGE_COMMANDS}
        add={openAdd}
        addLabel="Add Page…"
        onAdd={() => addChartPage(scene, pages, getOwn(PAGE_TEMPLATES, diagramTypeOf(scene).id)!, theme)}
        onSetup={setSetupFor}
      />
      <PageSetupDialog
        key={setupFor}
        page={setupPage ? { name: pageName(setupPage, index), size: setupPage } : null}
        onApply={(size) => { if (setupFor !== null) pages.resize(setupFor, size); }}
        onClose={() => setSetupFor(null)}
      />
      {adding && <AddPageDialog scene={scene} pages={pages} theme={theme} onClose={() => setAdding(false)} />}
    </>
  );
}
