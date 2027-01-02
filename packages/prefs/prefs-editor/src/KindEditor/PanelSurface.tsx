import { useLayoutEffect, useMemo, useState } from 'react';
import { deepEqual } from '@weasel-js/registry';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodeRoutingEntry, type Scene } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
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

const lastEdit = (scene: BenchScene): string | undefined => scene.historyEntries().at(-1)?.id;

/** Write `value` into the node's data, unless it holds it already, and record no edit. */
function hold(scene: BenchScene, id: typeof FIRST, value: unknown): void {
  if (deepEqual(sampleOf(scene, id), value)) return;
  scene.untracked(() => scene.update(id, { data: { [SAMPLE_KEY]: value } }));
}

/**
 * The sample as an inspector draws it: `SelectionPanel` over a scratch scene of two nodes holding it in their data.
 * Mixed, both are selected and the second holds another value. The scene lasts as long as the surface, so a slider's
 * drag writes into the same nodes from start to end; the bench's value is written into them, and an edit read back
 * once it is committed: a draft, and what a cancel puts back, stay in the scene.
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
    const made: BenchScene = createScene<Record<string, unknown>, 'default', unknown>({ historyLimit: 1, composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    for (const id of [FIRST, SECOND]) made.add({ id, kind: 'mark', layer: 'default', pose: {}, data: {} });
    return made;
  });
  const other = useMemo(() => mixed ? differingValue(leaf, value) : undefined, [leaf, mixed, value]);
  const [revision, refresh] = useState(0);
  const report = useLatest(onValue);
  useLayoutEffect(() => {
    hold(scene, FIRST, value);
    const second = mixed && other !== undefined ? other : value;
    hold(scene, SECOND, second);
    let seen = lastEdit(scene);
    return scene.subscribe(() => {
      // The panel writes its drafts untracked, so only a committed edit adds an entry.
      const edit = lastEdit(scene);
      if (edit === seen) return;
      seen = edit;
      const now = sampleOf(scene, FIRST);
      if (!deepEqual(now, value)) report.current(now);
      refresh((n) => n + 1);
    });
  }, [scene, value, mixed, other, report, revision]);
  return (
    <SelectionPanel scene={scene} selection={mixed ? BOTH : ONE} properties={[{ name: KIND, schema }]} routing={ROUTING}
      renderers={renderers} kindLabel={() => leaf.name || leaf.kind} />
  );
}
