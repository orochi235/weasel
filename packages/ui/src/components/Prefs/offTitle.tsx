import type { ReactNode } from 'react';
import s from './offTitle.module.css';

/** The name of a group or a section in a heading that is no frame, dimmed while `off`, as `MotifFrame disabled` dims a frame's title. */
export function offTitle(name: ReactNode, off: boolean): ReactNode {
  return off ? <span className={s.disabled}>{name}</span> : name;
}

/** A frame's `data-disabled` while `off`, marking it as `MotifFrame disabled` does without disabling its body. */
export function offAttrs(off: boolean): { 'data-disabled'?: string } {
  return off ? { 'data-disabled': '' } : {};
}
