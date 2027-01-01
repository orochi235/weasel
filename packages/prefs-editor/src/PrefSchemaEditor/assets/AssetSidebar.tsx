import type { ComponentProps } from 'react';
import { ResizeHandle } from '@weasel-js/ui';
import { AssetList } from './AssetList';
import type { PaneWidth } from '../paneWidths';
import s from '../PrefSchemaEditor.module.css';

/** The pane at the editor's far edge that lists its assets, and the handle that sizes it. */
export function AssetSidebar({ width, ...list }: ComponentProps<typeof AssetList> & { width: PaneWidth }) {
  return (
    <>
      <ResizeHandle className={s.asideHandle} invert {...width} aria-label="Resize sidebar" />
      <aside className={`${s.pane} ${s.aside}`} aria-label="Sidebar">
        <AssetList {...list} />
      </aside>
    </>
  );
}
