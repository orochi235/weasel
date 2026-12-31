import { useSyncExternalStore } from 'react';
import type { FeaturePreset, Scene } from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { SelectionPanel } from '@weasel-js/ui-canvas/components/inspector/SelectionPanel';
import type { StoatData, StoatLayer } from '../36-large/model';
import { DOCUMENT_UNITS } from '../35-forge/rulers';
import { StylePanel } from '../36-large/StylePanel';
import '../35-forge/Inspector.css';

export interface InspectorProps {
  /** The document. The inspector renders again on each change to it, whoever renders it. */
  scene: Scene<StoatData, StoatLayer>;
  /** The nodes it shows. Only their ids are read, so a story hands it a plain list. */
  selection: Pick<SelectionApi, 'current'>;
  /** The presets a canvas runs, which name the property schema it draws for each kind of node. */
  features: readonly FeaturePreset[];
}

/** The inspector: the selected nodes' properties, each kind's schema drawn by the kit's panel, and the selected boxes'
 *  fill and stroke. It takes what it reads as props and reads no context of Stoat's, so it renders alone. */
export function Inspector({ scene, selection, features }: InspectorProps) {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  return (
    <>
      {/* Given the document's unit scope, it shows a length in the units the selection's containers declare. */}
      <SelectionPanel
        scene={scene}
        selection={selection}
        features={features}
        units={DOCUMENT_UNITS}
        emptyState={<p className="stoat-empty">Nothing selected</p>}
      />
      {/* Each paint is edited whole, through the kit's style actions, which a canvas in scope registers. */}
      <SidebarPanel title="Style">
        <StylePanel scene={scene} selection={selection} />
      </SidebarPanel>
    </>
  );
}
