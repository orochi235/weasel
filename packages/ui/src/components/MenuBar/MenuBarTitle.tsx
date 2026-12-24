import type { KeyboardEvent } from 'react';
import { AccessLabel } from '../Menu/AccessLabel';
import s from './MenuBar.module.css';
import { isPrimaryPress } from '@weasel-js/gestures';

/** One title of a menu bar: a `menuitem` button that opens its menu. */
export function MenuBarTitle(props: {
  id: string; name: string; access: string | undefined;
  expanded: boolean; disabled: boolean; tabbable: boolean;
  register(el: HTMLButtonElement | null): void;
  onFocus(): void;
  /** A primary-button press on the title. */
  onPress(pointerId: number): void;
  /** The pointer moving onto the title, with the primary button held or not. */
  onEnter(pointerId: number | null): void;
  /** A click no pointer made: assistive technology activating the title. */
  onActivate(): void;
  onKey(e: KeyboardEvent<HTMLButtonElement>): void;
}) {
  return (
    <button
      ref={props.register}
      id={props.id}
      type="button"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={props.expanded}
      aria-disabled={props.disabled || undefined}
      tabIndex={props.tabbable ? 0 : -1}
      className={s.title}
      onFocus={props.onFocus}
      // The menu takes focus as it opens; the press must not move it back to the title.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => { if (isPrimaryPress(e)) props.onPress(e.pointerId ?? 0); }}
      // A touch or pen tap fires pointerenter just before its press, which then toggles the menu the enter opened.
      onPointerEnter={(e) => { if (e.pointerType !== 'touch' && e.pointerType !== 'pen') props.onEnter((e.buttons & 1) === 1 ? e.pointerId ?? 0 : null); }}
      onClick={(e) => { if (e.detail === 0) props.onActivate(); }}
      onKeyDown={props.onKey}
    >
      <AccessLabel label={props.name} access={props.access} className={s.titleLabel} />
    </button>
  );
}
