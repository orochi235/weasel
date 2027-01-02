import { useEffect, useMemo, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import {
  type Asset, type AssetChanges, type AssetExport, assetOf, exportOf, formatChanges, type PrefTypes,
  type SchemaChange, shownAssets, trackOrigins, type AssetSet, assetSetChanges,
} from '@weasel-js/prefs/edit';

const NO_CHANGES: readonly SchemaChange[] = [];

/** One asset's part of a submission: its changes since the baseline, and what it exports: its root as a TypeScript
 *  literal, or a Bundles asset's `weasel-bundles/1` JSON. */
export interface SentAsset {
  id: string;
  kind: Asset['kind'];
  changes: readonly SchemaChange[];
  literal: string;
}

/** Where an asset editor's changes go when the reader submits them: every changed asset, in the asset set's order. A promise it returns says whether they arrived. */
export type SubmitAssets = (assets: readonly SentAsset[]) => void | Promise<void>;

/** What an asset set has changed from its baseline, as the editor's panes ask for it. */
export interface AssetSetChanges {
  /** The ids of the changed assets. */
  ids: ReadonlySet<string>;
  /** The changes of the asset `id`; none for one that stands at its baseline. */
  of(id: string): readonly SchemaChange[];
  /** Every sent asset's changes as one list, which is empty when nothing sent changed and another list when anything does. */
  all: readonly SchemaChange[];
  /** The sent assets' changes as text: one asset's alone as `formatChanges` writes them, and several each under its asset's label. */
  text: string;
  /** What a submission hands over: every changed asset that is sent. */
  sent(types?: PrefTypes): SentAsset[];
  /** What the asset `id` exports as it stands. */
  exported(id: string, types?: PrefTypes): AssetExport;
  /** Follow every node from `before` to what it became in `after`, an edit made in one step, so it stays paired with
   *  its baseline whatever the later steps make of its key and its name. */
  follow(before: AssetSet, after: AssetSet): void;
}

function changesText(assetSet: AssetSet, each: readonly AssetChanges[]): string {
  // A lone dialog's changes need no heading, though a catalog is kept beside it, until that changes too.
  const [lone, ...more] = shownAssets(assetSet);
  if (more.length === 0 && each.every((c) => c.id === lone?.id)) return formatChanges(each[0]?.changes ?? NO_CHANGES);
  return each.map(({ id, changes }) => `${assetOf(assetSet, id)!.label}\n${formatChanges(changes)}`).join('\n\n');
}

/** What an asset set says of each asset beside its root, which the panes and `sends` read: one string to compare. */
const labelsOf = (assetSet: AssetSet): string =>
  JSON.stringify(assetSet.assets.map((a) => [a.id, a.label, a.kind, a.readOnly === true, a.kind === 'layout' ? a.over : null]));

/**
 * The changes from `base` to `assetSet`. An asset set `same` as the last one is not looked at again, so what the
 * panes are handed keeps its identity under a host that makes its asset set anew each time it draws. `report` is
 * called with the changed assets' ids on mount, and again whenever the set is another one. `sends` picks the assets whose
 * changes `all`, `text`, and `sent` carry; left out, every asset's.
 */
export function useAssetChanges(
  base: AssetSet, assetSet: AssetSet, same: (a: AssetSet, b: AssetSet) => boolean, report?: (ids: ReadonlySet<string>) => void,
  sends?: (asset: Asset) => boolean,
): AssetSetChanges {
  const [held, setHeld] = useState(assetSet);
  const current = held === assetSet || (same(held, assetSet) && labelsOf(held) === labelsOf(assetSet)) ? held : assetSet;
  if (current !== held) setHeld(current);
  const [tracked, setTracked] = useState(() => ({ base, origins: trackOrigins(base) }));
  const track = tracked.base === base ? tracked : { base, origins: trackOrigins(base) };
  if (track !== tracked) setTracked(track);
  const { origins } = track;
  const each = useMemo(() => assetSetChanges(base, current, origins), [base, current, origins]);
  // Keyed on which assets are sent, not on `sends` itself, so a host passing it inline keeps what the panes are handed.
  const sentIds = sends ? JSON.stringify(each.filter(({ id }) => sends(assetOf(current, id)!)).map(({ id }) => id)) : null;
  const changes = useMemo<AssetSetChanges>(() => {
    const by = new Map(each.map((c) => [c.id, c.changes]));
    const picked: ReadonlySet<string> | null = sentIds === null ? null : new Set(JSON.parse(sentIds) as string[]);
    const sent = picked ? each.filter(({ id }) => picked.has(id)) : each;
    return {
      ids: new Set(by.keys()),
      of: (id) => by.get(id) ?? NO_CHANGES,
      all: sent.flatMap((c) => c.changes),
      text: changesText(current, sent),
      sent: (types) => sent.map(({ id, changes }) => {
        const asset = assetOf(current, id)!;
        return { id, kind: asset.kind, changes, literal: exportOf(asset, base, origins.of(id), types).text };
      }),
      exported: (id, types) => exportOf(assetOf(current, id)!, base, origins.of(id), types),
      follow: origins.follow,
    };
  }, [base, current, origins, each, sentIds]);
  const reported = useLatest(report);
  const { ids } = changes;
  useEffect(() => {
    reported.current?.(ids);
  }, [ids, reported]);
  return changes;
}
