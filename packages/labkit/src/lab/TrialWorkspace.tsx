import { getOwn, setOwn } from '@weasel-js/registry';
import { useMemo } from 'react';
import { useStore } from 'zustand/react';
import type { TrialContribution, TrialSidebar } from '../chrome/types';
import type { LabStore } from '../state/store';
import type { UndockedPanels } from '../state/undock';
import { Trial } from '../trial/Trial';
import { useLabCommands } from './LabContext';
import type { LabProps } from './labProps';
import { useShownPanels } from './panelHost';
import { type PanelDescriptor, type TrialLayout, Workspace } from './Workspace';
import { panelNodeId } from './workspaceStore';

/** The undocked panels some trial can show now. */
function panelsOf(undocked: UndockedPanels, shown: ReadonlySet<string>): PanelDescriptor[] {
  return Object.entries(undocked)
    .filter(([key]) => shown.has(key))
    .map(([key, panel]) => ({
      key,
      title: panel.sectionId,
      as: panel.as,
      trialId: panel.trialId,
    }));
}

/** `next`, a layout of the tiles on screen, with the stored extents of the undocked panels that are not. */
function withHiddenPanels(
  next: TrialLayout,
  stored: TrialLayout,
  undocked: UndockedPanels,
  shown: ReadonlySet<string>,
): TrialLayout {
  const out = { ...next };
  for (const key of Object.keys(undocked)) {
    const extent = shown.has(key) ? undefined : getOwn(stored, panelNodeId(key));
    if (extent) setOwn(out, panelNodeId(key), extent);
  }
  return out;
}

/** Whether a double-click opens a trial in its lightbox, asked of its record when the lab's answer is a function. */
function doubleClickExpands(
  expand: NonNullable<LabProps['expandOnDoubleClick']>,
  store: LabStore,
): boolean | ((id: string) => boolean) {
  if (typeof expand !== 'function') return expand;
  return (id) => {
    const trial = store.getState().trials.find((t) => t.id === id);
    return trial ? expand(trial) : false;
  };
}

/** What every trial of a lab is rendered with. */
export interface TrialOptions {
  chrome: readonly TrialContribution[] | undefined;
  suppress: LabProps['suppress'];
  hide: LabProps['hide'];
  sidebar: TrialSidebar | undefined;
}

/** A lab's trials, a tile each, in the grid the lab's store lays out. */
export function TrialWorkspace({
  store,
  ids,
  expandOnDoubleClick,
  trialOptions,
}: {
  store: LabStore;
  ids: readonly string[];
  expandOnDoubleClick: NonNullable<LabProps['expandOnDoubleClick']>;
  trialOptions: TrialOptions;
}) {
  const commands = useLabCommands();
  const layout = useStore(store, (s) => s.layout);
  const undockedPanels = useStore(store, (s) => s.undockedPanels);
  const shown = useShownPanels();
  const panels = useMemo(() => panelsOf(undockedPanels, shown), [undockedPanels, shown]);
  return (
    <Workspace
      panels={panels}
      ids={ids}
      resizable
      reorderable
      onReorder={(next) => commands.reorderTrials(next)}
      layout={layout as TrialLayout}
      onLayoutChange={(next) => {
        const held = store.getState();
        held.setLayout(
          withHiddenPanels(next, held.layout as TrialLayout, held.undockedPanels, shown),
        );
      }}
      expandOnDoubleClick={doubleClickExpands(expandOnDoubleClick, store)}
    >
      {ids.map((id) => (
        <Trial key={id} id={id} {...trialOptions} />
      ))}
    </Workspace>
  );
}
