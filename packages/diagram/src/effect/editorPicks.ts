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
  if (!positional(pick.id)) return built.wireOf(pick.id) === undefined ? null : pick;
  const sameEnds = (edge: DataEdge) => wireEnds(edge).every((end, i) => end === pick.ends[i]);
  const current = built.data.edges.find((edge) => edgeIdOf(edge) === pick.id);
  if (current !== undefined && built.wireOf(pick.id) !== undefined && sameEnds(current)) return pick;
  const matches = built.data.edges.filter((edge) =>
    built.wireOf(edgeIdOf(edge)) !== undefined && sameEnds(edge),
  );
  if (matches.length !== 1) return null;
  const id = edgeIdOf(matches[0]!);
  return id === pick.id ? pick : { ...pick, id };
}

/**
 * Turns `DiagramView`'s picks into stage and cluster picks. Each of the three
 * is kept here while its prop leaves it uncontrolled, so a controlled
 * `selected` of null does not clear a picked cluster or wire. `shown` is
 * `undefined` until selection is controlled or a wire has been picked.
 */
export function useEditorPicks(built: EditorScene, given: Given) {
  const [stage, setStage] = useState<string | null>(null);
  const [cluster, setCluster] = useState<string | null>(null);
  const [selection, setSelection] = useState<readonly (string | WirePick)[]>([]);
  const [mirror, setMirror] = useState(false);
  const latest = useLatest({ built, given });
  const pick = useCallback((id: string | null, ids: readonly string[] = id === null ? [] : [id]) => {
    const { built: b, given: g } = latest.current;
    const s = id === null ? undefined : b.stageOf(id);
    const k = id === null ? undefined : b.clusterOf(id);
    setStage(s ?? null);
    setCluster(k ?? null);
    const nodes = ids.filter((i) => isPart(b, i));
    const next = ids.flatMap((i): (string | WirePick)[] => {
      if (isPart(b, i)) return [i];
      const edge = pickedWire(b, i);
      return edge === null ? [] : [edge];
    });
    setSelection(next);
    if (next.some((i) => typeof i !== 'string')) setMirror(true);
    g.onSelect?.(s ?? null, nodes);
    g.onSelectCluster?.(k ?? null);
  }, [latest]);
  const unpick = useCallback(() => setSelection((ids) => ids.filter((id) => typeof id === 'string')), []);
  const shownStage = given.selected !== undefined ? given.selected : stage;
  const shownCluster = given.selectedCluster !== undefined ? given.selectedCluster : cluster;
  const controlled = given.selected !== undefined || given.selectedCluster !== undefined;
  const live = (id: string | null) => (id !== null && isPart(built, id) ? id : null);
  const part = controlled ? live(shownStage) ?? live(shownCluster) : null;
  const resolved = selection.flatMap((item): (string | WirePick)[] => {
    if (typeof item === 'string') return live(item) === null ? [] : [item];
    const wire = part === null ? resolveWire(built, item) : null;
    return wire === null ? [] : [wire];
  });
  if (selection.length !== resolved.length || resolved.some((item, i) => item !== selection[i])) setSelection(resolved);
  const wire = resolved.filter((item) => typeof item !== 'string').at(-1);
  const shown = controlled ? part ?? wire?.id ?? null
    : mirror ? resolved.map((item) => typeof item === 'string' ? item : item.id) : undefined;
  return { pick, unpick, shown };
}
