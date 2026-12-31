/** The editor's surface host outside the editor, for the command bar's stories and the surface tests: what each
 *  asset reads, over a scene and selection the caller owns, with the menu host the strips open their menus in. */
import { useState, type ReactElement, type ReactNode } from 'react';
import type { SelectionApi } from '@weasel-js/routing';
import { createMeasurements } from '@weasel-js/measure';
import type { FilletControlsSelection } from '@weasel-js/path-tools';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { ANNOTATION_LAYER, type DrawScene } from '../drawDocument';
import { SurfaceHostContext } from './hostContext';
import type { SidebarHost } from './types';

/** No path in path edit, so Fillet asks for a corner. */
const NO_PATH_EDIT: FilletControlsSelection = { editingId: () => null, selectedAnchors: () => new Set(), subscribe: () => () => {} };

/** A surface host over `scene` and `selection`, its document state kept here; `over` replaces any of its fields. */
export function useFixtureSurfaceHost(scene: DrawScene, selection: SelectionApi, over: Partial<SidebarHost> = {}): SidebarHost {
  const [measurements] = useState(() => createMeasurements({ layer: ANNOTATION_LAYER }));
  const [filename, setFilename] = useState('drawing');
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [docSelected, setDocSelected] = useState(false);
  const [simplifyTolerance, setSimplifyTolerance] = useState(1);
  return {
    scene, selection, measurements, filename, setFilename, backgroundColor, setBackgroundColor,
    paperSize: 'letter', setPaperSize: () => {}, docSelected, setDocSelected,
    filletSelection: NO_PATH_EDIT, simplifyTolerance, setSimplifyTolerance, ...over,
  };
}

/** `children` under `host`, beside the menu host, as the editor shell mounts them. */
export function SurfaceFixture({ host, children }: { host: SidebarHost; children: ReactNode }): ReactElement {
  return (
    <SurfaceHostContext.Provider value={host}>
      {children}
      <ContextMenuHost />
    </SurfaceHostContext.Provider>
  );
}
