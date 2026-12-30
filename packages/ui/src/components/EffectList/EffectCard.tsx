import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref, useCallback, useLayoutEffect, useRef } from 'react';
import { activeNear, focusIsNowhere, rootOf } from '../../focusNear';
import { useNativeHold } from '../Disabled/nativeHold';
import { Icon } from '../Icon/Icon';
import { icon } from '../../icons.gen';
import f from '../Field/Field.module.css';
import { ReorderHandle } from '../ReorderHandle/ReorderHandle';
import { Switch } from '../Switch';
import type { EffectKind, EffectListItem } from './EffectList';
import s from './EffectList.module.css';

interface EffectCardProps {
  cardRef: Ref<HTMLDivElement>;
  numberRef: Ref<HTMLButtonElement>;
  removeRef: Ref<HTMLButtonElement>;
  item: EffectListItem;
  index: number;
  kind: EffectKind | undefined;
  /** Every kind in the list, drawn unseen under this card's label so each label's column is as wide as the widest. */
  kinds: readonly EffectKind[];
  /** The kind's color as CSS. */
  color: string | undefined;
  open: boolean;
  dragging: boolean;
  drop: 'before' | 'after' | undefined;
  ancestorNudges: boolean;
  onGripDown: ((e: PointerEvent) => void) | undefined;
  onToggleOpen(): void;
  focusNumber(): void;
  onKeyDown(e: KeyboardEvent): void;
  onPatch(next: Partial<EffectListItem>): void;
  /** An Alt-click on the card's switch: run this card alone. */
  onSolo(): void;
  onDuplicate: (() => void) | undefined;
  onRemove: (() => void) | undefined;
  /** The name is a field; otherwise plain text. */
  renamable: boolean;
  /** Drawn after the name. */
  headerEnd: ReactNode;
  children: ReactNode;
}

/** One card of a `EffectList`: its header row, and its body when it is open. */
export function EffectCard({
  cardRef, numberRef, removeRef, item, index, kind, kinds, open, color, dragging, drop, ancestorNudges, onGripDown, onToggleOpen, focusNumber, onKeyDown, onPatch, onSolo, onDuplicate, onRemove, renamable, headerEnd, children,
}: EffectCardProps) {
  const bodyRef = useBodyFocus(focusNumber);
  // The list's scope holds these, as it does the card's switch and number.
  const nameHold = useNativeHold({});
  const duplicateHold = useNativeHold({}, { readonlyRole: false, changes: true });
  const removeHold = useNativeHold({}, { readonlyRole: false, changes: true });
  return (
    <div
      ref={cardRef}
      className={s.card}
      style={color === undefined ? undefined : ({ '--_effect-kind': color } as CSSProperties)}
      data-open={open || undefined}
      data-off={!item.on || undefined}
      data-dragging={dragging || undefined}
      data-drop-before={drop === 'before' || undefined}
      data-drop-after={drop === 'after' || undefined}
      onKeyDown={onKeyDown}
    >
      <div className={s.head}>
        <ReorderHandle
          ref={numberRef}
          className={s.number}
          label={item.name}
          badge={index + 1}
          pressed={open}
          onPointerDown={onGripDown}
          ancestorNudges={ancestorNudges}
          onClick={onToggleOpen}
        />
        <RunSwitch name={item.name} on={item.on} onToggle={(on) => onPatch({ on })} onSolo={onSolo} />
        <span className={s.kind}>
          <KindLabel kind={kind} fallback={item.kind} />
          {kinds.map((k, i) => (
            <KindLabel key={i} kind={k} sizer />
          ))}
        </span>
        {renamable
          ? nameHold.wrap(
            <input
              type="text"
              className={`${f.frame} ${s.name}`}
              aria-label={`Name of card ${index + 1}`}
              {...nameHold.attrs}
              readOnly={nameHold.refuses}
              value={item.name}
              onChange={(e) => onPatch({ name: e.target.value })}
            />,
          )
          : <span className={`${s.name} ${s.nameText}`}>{item.name}</span>}
        {headerEnd !== undefined && headerEnd !== null && <span className={s.headEnd}>{headerEnd}</span>}
        {onDuplicate && duplicateHold.wrap(
          <button type="button" className={s.action} aria-label={`Duplicate ${item.name}`} {...duplicateHold.attrs} onClick={onDuplicate}>
            <Icon name={icon('clone')} size={16} />
          </button>,
        )}
        {onRemove && removeHold.wrap(
          <button ref={removeRef} type="button" className={s.action} aria-label={`Remove ${item.name}`} {...removeHold.attrs} onClick={onRemove}>
            <Icon name={icon('close')} size={16} />
          </button>,
        )}
      </div>
      {children !== undefined && children !== null && <div ref={bodyRef} className={s.body}>{children}</div>}
    </div>
  );
}

function RunSwitch({ name, on, onToggle, onSolo }: {
  name: string;
  on: boolean;
  onToggle(on: boolean): void;
  onSolo(): void;
}) {
  // A label can forward a second click to its input without the original modifiers.
  const alt = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clear = () => {
    clearTimeout(timeout.current);
    alt.current = false;
  };
  const expire = () => {
    clearTimeout(timeout.current);
    timeout.current = setTimeout(clear, 0);
  };
  const press = (e: { altKey: boolean }) => {
    clear();
    alt.current = e.altKey;
  };
  return (
    <span
      className={s.switchEvents}
      onPointerDownCapture={press}
      onPointerUpCapture={expire}
      onPointerLeave={clear}
      onPointerCancelCapture={clear}
      onBlur={clear}
      onKeyDownCapture={(e) => { if (e.key === ' ') press(e); }}
      onKeyUpCapture={(e) => { if (e.key === ' ') expire(); }}
      onClickCapture={(e) => {
        alt.current ||= e.altKey;
        expire();
      }}
    >
      <Switch className={s.switch} isSelected={on} onChange={(next) => {
        const solo = alt.current;
        clear();
        if (solo) onSolo();
        else onToggle(next);
      }} aria-label={`Run ${name}`} />
    </span>
  );
}

function KindLabel({ kind, fallback, sizer = false }: { kind: EffectKind | undefined; fallback?: string; sizer?: boolean }) {
  return (
    <span className={sizer ? s.kindSizer : s.kindLabel} aria-hidden={sizer || undefined}>
      {kind?.icon !== undefined && <Icon name={kind.icon} size={14} />}
      {kind?.label ?? fallback}
    </span>
  );
}

function useBodyFocus(focusNumber: () => void): (body: HTMLDivElement | null) => (() => void) | undefined {
  const lost = useRef<{ body: HTMLDivElement; root: Document | ShadowRoot } | null>(null);
  const bodyRef = useCallback((body: HTMLDivElement | null) => {
    if (!body) return undefined;
    return () => {
      if (body.contains(activeNear(body))) lost.current = { body, root: rootOf(body) };
    };
  }, []);

  useLayoutEffect(() => {
    const was = lost.current;
    lost.current = null;
    if (!was || was.body.isConnected) return;
    const { body, root } = was;
    const fellBackToHost = 'host' in root && root.activeElement === null && activeNear(root.host) === root.host;
    if (fellBackToHost || focusIsNowhere(body)) focusNumber();
  });
  return bodyRef;
}
