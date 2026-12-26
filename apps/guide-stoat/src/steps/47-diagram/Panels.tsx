import type { CSSProperties, ReactNode, RefObject } from 'react';
import type { FeaturePreset, PlacedPage, Scene, SelectionApi } from '@weasel-js/core';
import { usePref } from '@weasel-js/prefs/react';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Sidebar } from '@weasel-js/ui/components/Sidebar';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { Tab, TabList, TabPanel, Tabs } from '@weasel-js/ui/components/Tabs';
import type { StoatData, StoatLayer } from './model';
import { HistoryPanel } from '../07-history/HistoryPanel';
import { Inspector } from './Inspector';
import { LIST_NODE_LIMIT } from './large';
import type { StoatPrefs } from '../46-chart/prefs';
import { SelectionList } from './SelectionList';
import { TABS, type TabId } from '../32-editor/shell';
import type { SideFit } from '../46-chart/sideFit';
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
  const listed = scene.nodes.size <= LIST_NODE_LIMIT;
  const unlisted = (
    <p className="stoat-unlisted">This document has too many nodes to list. The canvas still selects them.</p>
  );
  return (
    <>
      {/* The seam between the canvas and the panels: a drag or the arrow keys set the sidebar's width. */}
      <ResizeHandle className="stoat-seam" invert={!rtl} {...seam} aria-label="Resize panels" />
      <Sidebar
        side="right" aria-label="Sidebar" className="stoat-side"
        style={{ '--stoat-side': `${seam.value}px` } as CSSProperties}
      >
        <SidebarPanel title="Overview">{overview}</SidebarPanel>
        <Tabs className="stoat-tabs" selectedKey={tab} onSelectionChange={(key) => setTab(key as TabId)}>
          <TabList aria-label="Panels">
            {Object.entries(TABS).map(([id, name]) => <Tab key={id} id={id}>{name}</Tab>)}
          </TabList>
          {/* A panel is mounted only while its tab is the open one. */}
          <TabPanel id="inspector">
            {/* The inspector: each selected node's kind names the property schema it draws, from the canvas's presets. */}
            <Inspector scene={scene} selection={selection} features={features} />
          </TabPanel>
          {/* The two lists draw a row for every node, so a document past the limit gets a line in their place. */}
          <TabPanel id="boxes">
            {listed ? <SelectionList scene={scene} selection={selection} pages={pages} /> : unlisted}
          </TabPanel>
          <TabPanel id="order">
            {listed ? <TreePanel scene={scene} /> : unlisted}
          </TabPanel>
        </Tabs>
        {/* The scene's undo history, under the tabs whichever one is open. */}
        <SidebarPanel title="History">
          <HistoryPanel scene={scene} />
        </SidebarPanel>
      </Sidebar>
    </>
  );
}
