import { useLayoutEffect, useMemo, useState } from 'react';
import { deepEqual } from '@weasel-js/registry';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodeRoutingEntry, type Scene } from '@weasel-js/core';
import type { PrefLeaf } from '@weasel-js/prefs';
import { benchSchemas, differingValue, SAMPLE_KEY } from '@weasel-js/prefs/edit';
import { SelectionPanel } from '@weasel-js/ui-canvas';
import type { LeafRenderer } from '@weasel-js/ui';

const KIND = 'sample';
const FIRST = asNodeId('first');
const SECOND = asNodeId('second');
const ROUTING: readonly NodeRoutingEntry[] = [{ name: KIND, matches: () => true }];
const ONE = { current: [FIRST] };
const BOTH = { current: [FIRST, SECOND] };

type BenchScene = Scene<Record<string, unknown>, 'default', unknown>;

const sampleOf = (scene: BenchScene, id: typeof FIRST): unknown => scene.get(id)?.data[SAMPLE_KEY];

/** Write `value` into the node's data, unless it holds it already. */
function hold(scene: BenchScene, id: typeof FIRST, value: unknown): void {
  if (deepEqual(sampleOf(scene, id), value)) return;
  scene.update(id, { data: { [SAMPLE_KEY]: value } });
}

/**
 * The sample as an inspector draws it: `SelectionPanel` over a scratch scene of two nodes holding it in their data.
 * Mixed, both are selected and the second holds another value. The scene lasts as long as the surface, so a slider's
 * drag writes into the same nodes from start to end; the bench's value is written into them, and an edit read back.
 */
export function PanelSurface({ leaf, value, mixed, renderers, onValue }: {
  leaf: PrefLeaf;
  value: unknown;
  mixed: boolean;
  renderers?: Record<string, LeafRenderer>;
  onValue(value: unknown): void;
}) {
  const schema = useMemo(() => benchSchemas(leaf).panel, [leaf]);
  const [scene] = useState(() => {
    const made: BenchScene = createScene<Record<string, unknown>, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    for (const id of [FIRST, SECOND]) made.add({ id, kind: 'mark', layer: 'default', pose: {}, data: {} });
    return made;
  });
  const other = useMemo(() => mixed ? differingValue(leaf, value) : undefined, [leaf, mixed, value]);
  const [revision, refresh] = useState(0);
  useLayoutEffect(() => {
    hold(scene, FIRST, value);
    const second = mixed && other !== undefined ? other : value;
    hold(scene, SECOND, second);
    return scene.subscribe(() => {
      const now = sampleOf(scene, FIRST);
      if (!deepEqual(now, value)) onValue(now);
      else if (!deepEqual(sampleOf(scene, SECOND), second)) refresh((n) => n + 1);
    });
  }, [scene, value, mixed, other, onValue, revision]);
  return (
    <SelectionPanel scene={scene} selection={mixed ? BOTH : ONE} properties={[{ name: KIND, schema }]} routing={ROUTING}
      renderers={renderers} kindLabel={() => leaf.name || leaf.kind} />
  );
}
