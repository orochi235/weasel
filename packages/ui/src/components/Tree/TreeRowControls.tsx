import type { MouseEvent, ReactNode } from 'react';
import { Disabled } from '../Disabled';
import { useDisabledAccess } from '../Disabled/Disabled';
import s from './Tree.module.css';

/** The attribute a row's control cell carries, for the tree to find it from a key on the row. */
export const CONTROLS_ATTR = 'data-tree-controls';

const refuse = (e: MouseEvent): void => {
  e.preventDefault();
  e.stopPropagation();
};

/** A treegrid row's cell of controls, held with a disabled row as with a disabled tree. */
export function TreeRowControls({ disabled, children }: { disabled: boolean; children: ReactNode }) {
  return <Disabled when={disabled}><Cell>{children}</Cell></Disabled>;
}

/** The scopes around it hold only kit controls, so the cell refuses for the rest. One with a reason to tell stays
 *  reachable, and refuses the click that a press, Enter, and Space all make. */
function Cell({ children }: { children: ReactNode }) {
  const { state, reachable } = useDisabledAccess();
  const refused = state === 'disabled' ? refuse : undefined;
  return (
    <div
      role="gridcell" className={s.controls} {...{ [CONTROLS_ATTR]: '' }}
      inert={!reachable || undefined} onClickCapture={refused} onAuxClickCapture={refused}
    >
      {children}
    </div>
  );
}
