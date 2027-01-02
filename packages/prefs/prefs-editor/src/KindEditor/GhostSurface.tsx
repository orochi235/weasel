import { useLatest } from '@weasel-js/react';
import { useRef, useState } from 'react';
import type { PrefLeaf } from '@weasel-js/prefs';
import type { ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { DragGhost, type LeafRenderer, useDisabled } from '@weasel-js/ui';
import { GHOST_WIDTH, NodeGhost } from '../PrefSchemaEditor/structure/NodeGhost';
import s from './KindEditor.module.css';

/**
 * The sample as a schema editor drags it: its ghost at rest, and picked up to follow the pointer as it does over a
 * live preview.
 */
export function GhostSurface({ leaf, renderers, value, disabled = false }: {
  leaf: PrefLeaf;
  renderers?: Record<string, LeafRenderer>;
  value?: unknown;
  disabled?: boolean;
}) {
  const stage = useRef<HTMLDivElement | null>(null);
  const [at, setAt] = useState<{ left: number; top: number; width: number } | null>(null);
  const handle = useRef<HTMLDivElement | null>(null);
  const blocked = useLatest(useDisabled({ disabled }).disabled);
  const [drags] = useState((): ControlDrag[] => {
    let held = false;
    // Offset from the pointer, as the preview's ghost is, so what is under it stays visible.
    const follow = (p: { x: number; y: number }) => setAt({ left: p.x + 10, top: p.y + 10, width: GHOST_WIDTH.node });
    return [{
      id: 'ghost.carry', label: 'Carry', opens: 'travel',
      begin() {
        if (held || blocked.current) return null;
        held = true;
        return { move: follow, end: () => { held = false; setAt(null); }, live: () => !blocked.current };
      },
    }];
  });
  useControlDrags(handle, drags);
  return (
    <div ref={stage} className={s.ghostStage}>
      <div ref={handle} className={s.ghostHandle} data-dragging={at ? '' : undefined}>
        <div inert><NodeGhost node={leaf} renderers={renderers} value={value} /></div>
      </div>
      {at && stage.current && <DragGhost at={at} from={stage.current}><NodeGhost node={leaf} renderers={renderers} value={value} /></DragGhost>}
    </div>
  );
}
