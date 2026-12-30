/** What `EffectEditor` has picked, a stage, a cluster, or a wire, and what it hands `DiagramView` as picked. */
import { useLatest } from '@weasel-js/react';
import { useCallback, useState } from 'react';
import { edgeIdOf } from '../fromData';
import type { DataEdge } from '../dataTypes';
import { untapped } from './rack';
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

const wireEnds = (e: DataEdge) => [e.from, untapped(e.fromPort ?? ''), e.to, untapped(e.toPort ?? '')];
const positional = (id: string) => id.startsWith('~wire:');

function pickedWire(built: EditorScene, id: string) {
  const edge = built.data.edges.find((e) => edgeIdOf(e) === id);
  return edge === undefined || built.wireOf(id) === undefined ? null : { id, ends: wireEnds(edge) };
}

type WirePick = NonNullable<ReturnType<typeof pickedWire>>;

function resolveWire(built: EditorScene, pick: WirePick): WirePick | null {
  if (!positional(pick.id)) {
    return built.wireOf(pick.id) === undefined ? null : pick;
  }
  const matches = built.data.edges.filter((edge) =>
    built.wireOf(edgeIdOf(edge)) !== undefined && wireEnds(edge).every((end, i) => end === pick.ends[i]),
  );
  if (matches.length !== 1) return null;
  const id = edgeIdOf(matches[0]!);
  return id === pick.id ? pick : { ...pick, id };
}

/**
 * Turns `DiagramView`'s picks into stage and cluster picks. Each of the three
 * is kept here while its prop leaves it uncontrolled, so a controlled
 * `selected` of null does not clear a picked cluster or wire. `shown` is
 * `undefined` while neither prop is given and there are no wire picks.
 */
export function useEditorPicks(built: EditorScene, given: Given) {
  const [stage, setStage] = useState<string | null>(null);
  const [cluster, setCluster] = useState<string | null>(null);
  const [edges, setEdges] = useState<readonly WirePick[]>([]);
  const [parts, setParts] = useState<readonly string[]>([]);
  const [mirror, setMirror] = useState(false);
  const latest = useLatest({ built, given });
  const pick = useCallback((id: string | null, ids: readonly string[] = id === null ? [] : [id]) => {
    const { built: b, given: g } = latest.current;
    const s = id === null ? undefined : b.stageOf(id);
    const k = id === null ? undefined : b.clusterOf(id);
    setStage(s ?? null);
    setCluster(k ?? null);
    const wires = ids.flatMap((i) => pickedWire(b, i) ?? []);
    const nodes = ids.filter((i) => isPart(b, i));
    setEdges(wires);
    setParts(nodes);
    if (wires.length > 0) setMirror(true);
    g.onSelect?.(s ?? null, nodes);
    g.onSelectCluster?.(k ?? null);
  }, [latest]);
  const unpick = useCallback(() => setEdges([]), []);
  const shownStage = given.selected !== undefined ? given.selected : stage;
  const shownCluster = given.selectedCluster !== undefined ? given.selectedCluster : cluster;
  const resolved = edges.flatMap((edge) => resolveWire(built, edge) ?? []);
  const wire = resolved.at(-1)?.id ?? null;
  const controlled = given.selected !== undefined || given.selectedCluster !== undefined;
  const live = (id: string | null) => (id !== null && isPart(built, id) ? id : null);
  const part = controlled ? live(shownStage) ?? live(shownCluster) : null;
  // A controlled selection moving onto a part replaces the wire pick, so it can't resurface once that selection clears.
  if (edges.length > 0 && part !== null) setEdges([]);
  else if (edges.length !== resolved.length || resolved.some((edge, i) => edge !== edges[i])) setEdges(resolved);
  const shown = controlled ? part ?? wire : mirror ? [...parts.filter((id) => live(id) !== null), ...resolved.map((edge) => edge.id)] : undefined;
  return { pick, unpick, shown };
}
