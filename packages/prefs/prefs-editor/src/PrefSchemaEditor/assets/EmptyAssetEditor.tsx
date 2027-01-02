import { useEffect } from 'react';
import { createHistory } from '@weasel-js/core';
import { type AssetSet, NO_TYPES, sameRoots } from '@weasel-js/prefs/edit';
import { useKindsAnnex } from '../../KindEditor/useKindsAnnex';
import type { AssetEditorProps } from './AssetEditor';
import { AssetSidebar } from './AssetSidebar';
import { EditorBar } from '../EditorBar';
import { EditorPrefsButton, type EditorPrefs } from '../editorPrefs';
import { usePaneWidths } from '../paneWidths';
import { useAssetChanges } from './useAssetChanges';
import s from '../PrefSchemaEditor.module.css';

const NO_KINDS = {};
const nothing = (): void => {};

/**
 * The asset editor over a set with no asset to show: its bar, a message, and the list, where `elsewhere`'s assets can
 * still be picked. `emptied` says the set held one before, so the draft kept of it is replaced by what is left; a set
 * that has held none yet leaves a draft for the first one to open.
 */
export function EmptyAssetEditor({ assetSet, base, emptied, editorPrefs, codec, same = sameRoots, list, elsewhere, order, onElsewhere, onChangedAssets, sends, kinds = NO_KINDS, types = NO_TYPES, renderers, draftKey, draftStorage, prefs, bar, className }: AssetEditorProps & {
  base: AssetSet;
  emptied: boolean;
  editorPrefs: EditorPrefs;
}) {
  const widths = usePaneWidths(editorPrefs, list === true);
  const annex = useKindsAnnex({ bar, kinds, types, renderers, prefs, className });
  const { ids } = useAssetChanges(base, assetSet, same, onChangedAssets, sends);
  useEffect(() => {
    if (!emptied || draftKey === undefined) return;
    if (same(assetSet, base)) codec.dropDraft(draftKey, draftStorage);
    else codec.saveDraft(draftKey, assetSet, base, createHistory(null).serialize(), Date.now(), draftStorage);
  }, [emptied, draftKey, draftStorage, codec, same, assetSet, base]);
  return annex.editor ?? (
    <div className={[s.editor, list && s.listed, className].filter(Boolean).join(' ')} ref={widths.ref} style={widths.style}>
      <EditorBar lead={annex.lead} toolSlot={nothing} canUndo={false} canRedo={false} onStep={nothing} draftSavedAt={null} onDiscard={nothing}
        prefs={<EditorPrefsButton prefs={editorPrefs} />} />
      <p className={`${s.storedEmpty} ${s.noAsset}`} role="status">There is no asset to edit.</p>
      {list && <AssetSidebar width={widths.aside} assets={[]} elsewhere={elsewhere} order={order} onElsewhere={onElsewhere} selected={null} changed={ids} onSelect={nothing} />}
    </div>
  );
}
