import { useMemo } from 'react';
import type { SelectionApi } from '@weasel-js/routing';
import type { Measurements } from '@weasel-js/measure';
import type { FilletControlsSelection } from '@weasel-js/path-tools';
import type { DrawScene } from '../drawDocument';
import { useSimplifyTolerance } from '../ui/PathCommands';
import type { useDocumentState } from '../useDocumentState';
import type { SidebarHost } from './types';

export interface EditorSurfaceHostInput {
  scene: DrawScene;
  selection: SelectionApi;
  measurements: Measurements;
  doc: ReturnType<typeof useDocumentState>;
  filletSelection: FilletControlsSelection;
}

/** The editor state every surface's assets read, for `SurfaceHostContext`. */
export function useEditorSurfaceHost({ scene, selection, measurements, doc, filletSelection }: EditorSurfaceHostInput): SidebarHost {
  const [simplifyTolerance, setSimplifyTolerance] = useSimplifyTolerance();
  const { filename, setFilename, backgroundColor, setBackgroundColor, paperSize, setPaperSize, docSelected, setDocSelected } = doc;
  return useMemo((): SidebarHost => ({
    scene, selection, measurements,
    filename, setFilename, backgroundColor, setBackgroundColor, paperSize, setPaperSize, docSelected, setDocSelected,
    filletSelection, simplifyTolerance, setSimplifyTolerance,
  }), [scene, selection, measurements, filename, setFilename, backgroundColor, setBackgroundColor, paperSize, setPaperSize,
    docSelected, setDocSelected, filletSelection, simplifyTolerance, setSimplifyTolerance]);
}
