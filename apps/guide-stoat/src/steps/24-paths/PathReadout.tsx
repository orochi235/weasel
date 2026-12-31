import { useSyncExternalStore } from 'react';
import { nodeShapesOf, resolveEditablePathOf, shownNodeOf, type Scene } from '@weasel-js/core';
import { countPathAnchors, measurePath, pathToD } from '@weasel-js/geom';
import type { SelectionApi } from '@weasel-js/routing';
import type { PathEditStore } from '@weasel-js/path-tools';
import { DetailList, DetailRow } from '@weasel-js/ui/components/DetailList';
import numeric from '@weasel-js/theme/numeric.module.css';
import type { PathData } from './document';

interface PathReadoutProps {
  scene: Scene<PathData, 'default'>;
  selection: SelectionApi;
  /** Which path is open for path edit, and which of its anchors are selected. */
  pathEdit: PathEditStore;
}

/** A selected node's path, read back from the scene: its anchors, its length, whether it is open for path edit, and
 *  its SVG path data. The node is the open path while the selection holds it, since the canvas shows that path's
 *  anchors whenever it is selected, and otherwise the first selected node. The scene and the selection re-render the
 *  app, and the host says when the open path or its anchor selection changes. */
// --8<-- [start:path-readout]
export function PathReadout({ scene, selection, pathEdit }: PathReadoutProps) {
  const open = useSyncExternalStore(pathEdit.subscribe, pathEdit.editingId);
  const picked = useSyncExternalStore(pathEdit.subscribe, pathEdit.selectedAnchors);
  // The host keeps the path it opened through a deselect; it is open only while its node is selected.
  const id = selection.current.find((node) => node === open) ?? selection.current[0];
  // The node's path in world units, whatever group holds the node; null for a node with none.
  const path = id === undefined ? null : resolveEditablePathOf(shownNodeOf(scene, id, 'document'), nodeShapesOf(scene));
  if (id === undefined || path === null) {
    return <p className="paths-hint">Select a shape, or draw one with the pen.</p>;
  }
  return (
    <DetailList className={`paths-readout ${numeric.numeric}`}>
      <DetailRow label="Anchors"><output aria-label="Anchors">{countPathAnchors(path)}</output></DetailRow>
      <DetailRow label="Length">
        <output aria-label="Length">{(measurePath(path)?.length ?? 0).toFixed(1)}</output>
      </DetailRow>
      <DetailRow label="Path edit">
        <output aria-label="Path edit">{open === id ? `Open, ${picked.size} selected` : 'Closed'}</output>
      </DetailRow>
      {/* The path data comes last, since it is the row that grows. */}
      <DetailRow label="Path data">
        <output className="paths-data" aria-label="Path data">{pathToD(path)}</output>
      </DetailRow>
    </DetailList>
  );
}
// --8<-- [end:path-readout]
