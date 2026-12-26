import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { WeaselProvider, type View } from '@weasel-js/core';
import { useAutosave } from '@weasel-js/editor';
import { ThemeProvider } from '@weasel-js/theme/react';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { Tab, TabList, TabPanel, Tabs } from '@weasel-js/ui/components/Tabs';
import { HistoryPanel } from '../07-history/HistoryPanel';
import { ICONS } from '../36-large/icons';
import { stoatTheme } from '../31-themes/theme';
import { useSplit } from '../37-views/split';
import { openDocuments, type StoatScene, type PaneId } from './documents';
import { Pane } from './Pane';
import { PANES_KEY, panesOf, readPanes, restoreSelections, viewsOf } from './saved';
import './Sessions.css';

/** The left pane's width before the seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
const SPLIT = { value: 400, min: 200, max: 600 };

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Sessions() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="sessions">
      <WeaselProvider icons={ICONS}><SessionsEditor /></WeaselProvider>
    </ThemeProvider>
  );
}

// --8<-- [start:document-history]
/** A document's one history, which every session over it shares. The list steps it through the scene, so the
 *  selection an undo restores goes back into the scene's own session. */
function DocumentHistory({ scene }: { scene: StoatScene }) {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  return <div className="sessions-history"><HistoryPanel scene={scene} /></div>;
}
// --8<-- [end:document-history]

interface PaneRowProps {
  /** Where the seam was last dragged, held by the app so it outlives the tab. */
  dragged: number;
  /** Keeps the width a drag of the seam ends on. */
  onDrag: (width: number) => void;
  left: ReactNode;
  right: ReactNode;
}

/** Two panes and the seam between them, in a component of its own so the row is measured each time its tab opens. */
function PaneRow({ dragged, onDrag, left, right }: PaneRowProps) {
  const { row, width, seam } = useSplit(SPLIT, dragged, onDrag);
  return (
    <div ref={row} className="sessions-split" style={{ '--sessions-split': `${width}px` } as CSSProperties}>
      {left}
      <ResizeHandle {...seam} aria-label="Resize panes" />
      {right}
    </div>
  );
}

// --8<-- [start:sessions-editor]
function SessionsEditor() {
  // What the last visit kept of each pane, read once.
  const [saved] = useState(readPanes);
  // The documents and the sessions over them, held here so they outlive the tab that shows them.
  const [docs] = useState(() => {
    const opened = openDocuments();
    restoreSelections(opened.sessions, saved);
    return opened;
  });
  // Each pane's view. A canvas holds an uncontrolled view only while it is mounted, and a tab unmounts its canvases.
  const [views, setViews] = useState(() => viewsOf(saved));
  const [split, setSplit] = useState(SPLIT.value);
  // --8<-- [end:sessions-editor]
  // --8<-- [start:use-autosave]
  // Kept when the example unmounts or the page is hidden or left, never after each change. A save is scheduled each
  // time this component renders, and the selections live on the sessions, so it hears each of them.
  useSyncExternalStore(docs.sessions.left.subscribe, () => docs.sessions.left.getSelection());
  useSyncExternalStore(docs.sessions.right.subscribe, () => docs.sessions.right.getSelection());
  useSyncExternalStore(docs.sessions.second.subscribe, () => docs.sessions.second.getSelection());
  useAutosave(() => ({ primary: [PANES_KEY, panesOf(docs.sessions, views)] }), { debounceMs: Infinity });
  // --8<-- [end:use-autosave]

  // --8<-- [start:panes]
  const pane = (id: PaneId, name: string, claimKeys = false) => (
    <Pane
      id={id}
      name={name}
      session={docs.sessions[id]}
      view={views[id]}
      onViewChange={(view: View) => setViews((all) => ({ ...all, [id]: view }))}
      claimKeys={claimKeys}
    />
  );
  return (
    <Tabs className="sessions-tabs" defaultSelectedKey="first">
      <TabList aria-label="Documents">
        <Tab id="first">First</Tab>
        <Tab id="second">Second</Tab>
      </TabList>
      {/* One document, edited from two panes through two sessions. */}
      <TabPanel id="first" className="sessions-panel">
        <PaneRow dragged={split} onDrag={setSplit} left={pane('left', 'Left', true)} right={pane('right', 'Right')} />
        <DocumentHistory scene={docs.first} />
      </TabPanel>
      {/* Another document, with a history of its own. */}
      <TabPanel id="second" className="sessions-panel">
        {pane('second', 'Second', true)}
        <DocumentHistory scene={docs.second} />
      </TabPanel>
    </Tabs>
  );
}
// --8<-- [end:panes]
