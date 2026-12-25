import { useMemo, type MouseEvent } from 'react';
import { formatShortcut, modHeld } from '@weasel-js/gestures';
import type { MenuEntry } from '@weasel-js/menu';
import { ActionButton } from '../ActionButton/ActionButton';
import { useMenuTrigger } from '../Menu/useMenuTrigger';
import { useDisabled } from '../Disabled';
import { useLatest } from '@weasel-js/react';
import { Icon } from '../Icon/Icon';
import type { ToolRailButton, ToolRailStack } from './items';
import s from './ToolRail.module.css';

/** The modifier that makes a click on a stack step to its next member instead of opening its menu. */
export type StackCycleModifier = 'alt' | 'mod' | 'shift';

const held = (e: MouseEvent, mod: StackCycleModifier): boolean =>
  mod === 'alt' ? e.altKey
    : mod === 'shift' ? e.shiftKey
      : modHeld(e);

/**
 * One rail button standing for several. It shows the active member when it holds one, and otherwise the one last
 * pressed from it, and takes that member's class and, while it is enabled, its pointer and drag fields. A click opens
 * a menu of all of them, which follows the stack while it is open; a click with `cycle` held presses the next enabled
 * one.
 */
export function RailStack(props: {
  stack: ToolRailStack;
  cycle: StackCycleModifier;
  iconSize?: number;
  /** The member last used from the stack, kept by the rail so it outlives this component. */
  last: string | undefined;
  /** Records the member pressed from the stack. */
  onUse(member: string): void;
}) {
  const { stack: { members }, cycle, iconSize, last, onUse } = props;
  const current = members.find((m) => m.active);
  const face = current ?? members.find((m) => m.id === last) ?? members[0];
  const anyEnabled = members.some((m) => !m.disabled);
  const onUseRef = useLatest(onUse);
  const { disabled: railHeld } = useDisabled();
  // An open menu's rows that ran stale ask the stack as it is now; the rows themselves follow it (`entries` below).
  const live = useLatest({ members, held: railHeld });
  // Kept by `members`: the trigger redraws an open menu whenever this list's identity changes, so a list rebuilt on
  // every render would redraw it on every render.
  const entries = useMemo((): MenuEntry[] => {
    const choose = (m: ToolRailButton) => { onUseRef.current(m.id); m.onPress(); };
    const runLive = (id: string) => {
      const now = live.current.members.find((m) => m.id === id);
      if (now && !now.disabled && !live.current.held) choose(now);
    };
    return members.map((m) => ({
      kind: 'item',
      key: m.id,
      label: m.label,
      icon: m.icon,
      ...(m.description ? { description: m.description } : {}),
      ...(m.shortcut ? { shortcut: m.shortcut } : {}),
      ...(m.disabled ? { disabled: true, ...(m.disabledReason ? { disabledReason: m.disabledReason } : {}) } : {}),
      ...(m.active ? { current: true } : {}),
      run: () => runLive(m.id),
    }));
  }, [members, live, onUseRef]);
  const trigger = useMenuTrigger(undefined, railHeld || !anyEnabled, entries);
  const choose = (m: ToolRailButton) => { onUse(m.id); m.onPress(); };
  const onClick = (e: MouseEvent) => {
    if (!anyEnabled) return;
    if (!held(e, cycle)) { trigger.click(e, () => entries); return; }
    const from = members.indexOf(face);
    // A face that is not active is itself a press away, after every other member.
    const steps = current ? members.length - 1 : members.length;
    for (let step = 1; step <= steps; step++) {
      const next = members[(from + step) % members.length];
      if (!next.disabled) { choose(next); return; }
    }
  };

  return (
    <>
      {trigger.anchor}
      <ActionButton
        icon={<Icon name={face.icon} size={iconSize} />}
        label={face.label}
        description={face.description}
        shortcut={formatShortcut(face.shortcut)}
        active={current !== undefined}
        disabled={!anyEnabled}
        disabledReason={anyEnabled ? undefined : face.disabledReason}
        className={[s.item, face.className].filter(Boolean).join(' ')}
        popup={{ type: 'menu', ref: trigger.button, id: trigger.id, expanded: trigger.open, onPointerDown: trigger.press }}
        onPress={onClick}
        // A disabled face is as inert as its own button would be, though the stack stays enabled for its menu.
        onPointerDown={face.disabled ? undefined : face.onPointerDown}
        onDragStart={face.disabled ? undefined : face.onDragStart}
      />
      {trigger.portal}
    </>
  );
}
