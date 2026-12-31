import type { ComponentProps } from 'react';
import { ResizeHandle } from '@weasel-js/ui';
import { AssetList } from './AssetList';
import { PANE_RANGE, type usePaneWidths } from '../paneWidths';
import s from '../PrefSchemaEditor.module.css';

/** The pane at the editor's far edge that lists its assets, and the handle that sizes it. */
export function AssetSidebar({ width, ...list }: ComponentProps<typeof AssetList> & { width: ReturnType<typeof usePaneWidths>['aside'] }) {
  return (
    <>
      <ResizeHandle className={s.asideHandle} invert {...width} {...PANE_RANGE.aside} aria-label="Resize sidebar" />
      <aside className={`${s.pane} ${s.aside}`} aria-label="Sidebar">
        <AssetList {...list} />
      </aside>
    </>
  );
}
