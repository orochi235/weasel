import type { ReactNode } from 'react';
import { Caret } from '../../Caret';
import { shows } from '../../Field/fieldSemantics';
import s from '../Bar.module.css';
import type { Orientation } from '../../Run';

/** What a bar's popover or menu button reads: its glyph, its name and a caret. */
export function PopFace({ icon, label }: { icon?: ReactNode; label: string }) {
  return (
    <>
      {icon}
      <span className={s.popLabel}>{label}</span>
      <Caret className={s.caret} />
    </>
  );
}

/** The attributes of a bar's popover or menu button: the way its run goes, and whether it has a glyph, which stands for
 *  it alone down a vertical bar. */
export const popAttrs = (icon: ReactNode, orientation: Orientation) => ({ 'data-orientation': orientation, 'data-icon': shows(icon) ? '' : undefined });
