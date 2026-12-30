/** What `EffectEditor` has picked, a stage, a cluster, or a wire, and what it hands `DiagramView` as picked. */
import { useLatest } from '@weasel-js/react';
import { useCallback, useState } from 'react';
import type { EditorScene } from './editorMapping';

/** Whether a scene node is a stage or a cluster: the parts of a drawing a person picks. */
export const isPart = (built: EditorScene, id: string): boolean =>
  built.stageOf(id) !== undefined || built.clusterOf(id) !== undefined;

interface Given {
  selected?: string | null | undefined;
  selectedCluster?: string | null | undefined;
  onSelect?: ((stage: string | null, picked: readonly string[]) => void) | undefined;
  onSelectCluster?: ((cluster: string | null) => void) | undefined;
}

/**
 * Turns `DiagramView`'s picks into stage and cluster picks. Each of the three
 * is kept here while its prop leaves it uncontrolled, so a controlled
 * `selected` of null does not clear a picked cluster or wire. `shown` is
 * `undefined` while neither prop is given.
 */
export function useEditorPicks(built: EditorScene, given: Given) {
  const [stage, setStage] = useState<string | null>(null);
  const [cluster, setCluster] = useState<string | null>(null);
  const [edge, setEdge] = useState<string | null>(null);
  const latest = useLatest({ built, given });
  const pick = useCallback((id: string | null, ids: readonly string[] = id === null ? [] : [id]) => {
    const { built: b, given: g } = latest.current;
    const s = id === null ? undefined : b.stageOf(id);
    const k = id === null ? undefined : b.clusterOf(id);
    setStage(s ?? null);
    setCluster(k ?? null);
    setEdge(id !== null && s === undefined && k === undefined && b.wireOf(id) !== undefined ? id : null);
    g.onSelect?.(s ?? null, ids.filter((i) => isPart(b, i)));
    g.onSelectCluster?.(k ?? null);
  }, [latest]);
  const unpick = useCallback(() => setEdge(null), []);
  const shownStage = given.selected !== undefined ? given.selected : stage;
  const shownCluster = given.selectedCluster !== undefined ? given.selectedCluster : cluster;
  const wire = edge === null || built.wireOf(edge) === undefined ? null : edge;
  const controlled = given.selected !== undefined || given.selectedCluster !== undefined;
  const live = (id: string | null) => (id !== null && isPart(built, id) ? id : null);
  const part = controlled ? live(shownStage) ?? live(shownCluster) : null;
  // A controlled selection moving onto a part replaces the wire pick, so it can't resurface once that selection clears.
  if (edge !== null && (part !== null || wire === null)) setEdge(null);
  const shown = controlled ? part ?? wire : undefined;
  return { pick, unpick, shown };
}
