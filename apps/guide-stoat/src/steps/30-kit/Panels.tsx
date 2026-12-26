import type { CSSProperties, ReactNode, RefObject } from 'react';
import type { FeaturePreset, PlacedPage, Scene, SelectionApi } from '@weasel-js/core';
import { usePref } from '@weasel-js/prefs/react';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { Tab, TabList, TabPanel, Tabs } from '@weasel-js/ui/components/Tabs';
import { SelectionPanel } from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';
import type { StoatData, StoatLayer } from '../27-clipboard/model';
import { HistoryPanel } from '../07-history/HistoryPanel';
import type { StoatPrefs } from './prefs';
import { DOCUMENT_UNITS } from '../23-containers/rulers';
import { SelectionList } from './SelectionList';
import { TABS, type TabId } from './shell';
import type { SideFit } from './sideFit';
import { StylePanel } from '../27-clipboard/StylePanel';
import { TreePanel } from '../23-containers/TreePanel';
import { useRtl } from '../10-deps/useRtl';

interface PanelsProps {
  prefs: StoatPrefs;
  /** The sidebar's width, as the seam beside it sets it. */
  seam: SideFit['seam'];
  /** The row the canvas, the seam, and the sidebar are laid out in. */
  row: RefObject<HTMLElement | null>;
  scene: Scene<StoatData, StoatLayer>;
  selection: SelectionApi;
  /** The scene's pages, in order. */
  pages: readonly PlacedPage[];
  /** The main canvas's presets, which name the property schema the inspector draws for each kind. */
  features: readonly FeaturePreset[];
  /** The overview's canvas, which stays above the tabs. */
  overview: ReactNode;
}

/** The sidebar and the seam that sizes it. The overview stays in view, and the panels on the selection and the tree
 *  share the room under it as tabs: one is drawn at a time, and which one is a preference. The history is last. */
export function Panels({ prefs, seam, row, scene, selection, pages, features, overview }: PanelsProps) {
  // The sidebar is at the row's far end: right of the seam, or left of it in a right-to-left layout.
  const rtl = useRtl(row);
  const [tab, setTab] = usePref(prefs, 'shell.tab');
  return (
    <>
      {/* The seam between the canvas and the panels: a drag or the arrow keys set the sidebar's width. */}
      <ResizeHandle className="stoat-seam" invert={!rtl} {...seam} aria-label="Resize panels" />
      {/* No `side`: that names a physical edge, and the stylesheet borders the sidebar on the seam's side in either
          direction. */}
      <Sidebar
        aria-label="Sidebar" className="stoat-side"
        style={{ '--stoat-side': `${seam.value}px` } as CSSProperties}
      >
        {/* --8<-- [start:sidebar-panel] */}
        <SidebarPanel title="Overview">{overview}</SidebarPanel>
        <Tabs className="stoat-tabs" selectedKey={tab} onSelectionChange={(key) => setTab(key as TabId)}>
          <TabList aria-label="Panels">
            {Object.entries(TABS).map(([id, name]) => <Tab key={id} id={id}>{name}</Tab>)}
          </TabList>
          {/* A panel is mounted only while its tab is the open one. */}
          <TabPanel id="inspector">
            {/* The inspector: each selected node's kind names the property schema it draws, from the canvas's presets.
                Given the document's unit scope, it shows a length in the units the selection's containers declare. */}
            <SelectionPanel
              scene={scene}
              selection={selection}
              features={features}
              units={DOCUMENT_UNITS}
              emptyState={<p className="stoat-empty">Nothing selected</p>}
            />
            {/* The selected boxes' fill and stroke, each a whole paint edited through the kit's style actions. */}
            <SidebarPanel title="Style">
              <StylePanel scene={scene} selection={selection} />
            </SidebarPanel>
          </TabPanel>
          <TabPanel id="boxes">
            <SelectionList scene={scene} selection={selection} pages={pages} />
          </TabPanel>
          <TabPanel id="order">
            <TreePanel scene={scene} />
          </TabPanel>
        </Tabs>
        {/* The scene's undo history, under the tabs whichever one is open. */}
        <SidebarPanel title="History">
          <HistoryPanel scene={scene} />
        </SidebarPanel>
        {/* --8<-- [end:sidebar-panel] */}
      </Sidebar>
    </>
  );
}
