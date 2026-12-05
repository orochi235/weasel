import { useLayoutEffect, useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { IconRef } from '@weasel-js/icons';
import type { ColorSource } from '@weasel-js/paint';
import { getOwn } from '@weasel-js/registry';
import { useColorCss } from '@weasel-js/theme/react';
import { dropSide, moveItems, nudgeOf, soloChanges } from '@weasel-js/ui-input';
import { useReorderDragList } from '../../useReorderDragList';
import { useRemovedRowFocus } from '../../useRemovedRowFocus';
import { tintSource } from '../appearance';
import { holdScope, type HoldProps, useControlAccess } from '../Disabled';
import { EffectCard } from './EffectCard';
import s from './EffectList.module.css';

/** One operation in a {@link EffectList}: which kind it is, what it is called, and whether it runs. */
export interface EffectListItem {
  id: string;
  /** A key of the list's `kinds`. */
  kind: string;
  name: string;
  on: boolean;
}

/** How a {@link EffectList} draws one kind of operation. */
export interface EffectKind {
  label: string;
  /** The card's edge, tint, and number: an index into the theme's tint list, or a color source. */
  color: number | ColorSource;
  /** Drawn before the label. */
  icon?: IconRef;
}

/** Props for {@link EffectList}. */
export interface EffectListProps<T extends EffectListItem> extends HoldProps {
  items: readonly T[];
  kinds: Readonly<Record<string, EffectKind>>;
  /** The whole list after a move, a switch, a rename, a duplicate, or a removal. */
  onChange(next: T[]): void;
  /** The id of the card that is open. */
  selected?: string | null;
  /** A press on a card's number that does not drag it: its id, or `null` when it was the open card. */
  onSelectionChange?(id: string | null): void;
  /** The open card's settings, drawn under its header. */
  renderBody?(item: T): ReactNode;
  /** Drawn in each card's header after its name, open or not: a tag or readout of the consumer's own. */
  renderHeaderEnd?(item: T): ReactNode;
  /** A card's name is a field renamed in place. `false` draws it as plain text. Default `true`. */
  renamable?: boolean;
  /** A copy of `item` with an id of its own, inserted after it. Unset, cards have no duplicate button. */
  onDuplicate?(item: T): T;
  /** Cards have a remove button. Default `true`. */
  removable?: boolean;
  'aria-label'?: string;
  className?: string;
}

/**
 * An ordered list of effects or operations that run top to bottom, each drawn as a card
 * in its kind's color. A card is dragged by its number, or moved with Alt+Up / Alt+Down from anywhere in it;
 * a press on the number that does not drag opens or closes it. Each card switches on and off, is renamed in
 * place unless `renamable` is false, and can be duplicated and removed; an Alt-click on a card's switch runs that card alone, or, when it
 * already runs alone, every card again. Only the open card shows its body. Disabled or read-only, it takes no
 * move, switch, rename, duplicate or removal, and holds every control in the open card's body the same way; a
 * read-only list still opens and closes its cards.
 */
export function EffectList<T extends EffectListItem>({
  items,
  kinds,
  onChange,
  selected = null,
  onSelectionChange,
  renderBody,
  renderHeaderEnd,
  renamable = true,
  onDuplicate,
  removable = true,
  'aria-label': ariaLabel,
  className,
  ...hold
}: EffectListProps<T>) {
  const access = useControlAccess(hold);
  const held = access.state !== 'enabled';
  const css = useColorCss();
  const reorderItems = useMemo(() => items.map((it) => ({ id: it.id, label: it.name })), [items]);
  const kindList = useMemo(() => Object.values(kinds), [kinds]);
  const drag = useReorderDragList({
    items: reorderItems,
    selectedIds: [],
    onReorder: ([id], to) => {
      const from = items.findIndex((it) => it.id === id);
      if (!held && from >= 0) onChange(moveItems(items, [from], to));
    },
    // A press can start before the list is disabled and end after.
    onPress: (id) => {
      if (access.state !== 'disabled') onSelectionChange?.(selected === id ? null : id);
    },
  });
  const { targetIndex, draggedIds } = drag.state;
  // A card removed with focus in it hands focus to the remove button of the card that takes its place, else its number.
  const numbers = useRef(new Map<string, HTMLElement>());
  const removes = useRef(new Map<string, HTMLElement>());
  const kept = useRemovedRowFocus<HTMLDivElement>(reorderItems, (id) => {
    (removes.current.get(id) ?? numbers.current.get(id))?.focus();
  });

  // A browser drops focus from a node the reorder moves in the DOM. The owner can commit the move later, or never.
  const refocus = useRef<{ el: HTMLElement; items: readonly T[] } | null>(null);
  useLayoutEffect(() => {
    const mark = refocus.current;
    if (!mark) return;
    const active = document.activeElement;
    if (mark.items === items) {
      if (active !== mark.el) refocus.current = null;
      return;
    }
    refocus.current = null;
    if (mark.el.isConnected && (!active || active === document.body)) mark.el.focus();
  });

  const nudge = (e: KeyboardEvent, item: T, i: number): void => {
    // A list nested in a card's body has already taken the keys for its own card, held or not.
    if (e.defaultPrevented) return;
    const by = nudgeOf(e);
    if (by === null) return;
    e.preventDefault();
    if (held) return;
    if (drag.nudge(item.id, i, by)) refocus.current = { el: e.target as HTMLElement, items };
  };
  const patch = (id: string, next: Partial<EffectListItem>): void => {
    if (!held) onChange(items.map((it) => (it.id === id ? { ...it, ...next } : it)));
  };
  const solo = (id: string): void => {
    if (held) return;
    const changes = soloChanges(new Map(items.map((it) => [it.id, it.on])), new Set([id]));
    onChange(items.map((it) => (Object.hasOwn(changes, it.id) ? { ...it, on: changes[it.id]! } : it)));
  };
  const remove = (item: T): void => {
    if (held) return;
    onChange(items.filter((it) => it.id !== item.id));
    if (selected === item.id) onSelectionChange?.(null);
  };
  const duplicate = onDuplicate
    ? (item: T, i: number): void => {
      if (!held) onChange([...items.slice(0, i + 1), onDuplicate(item), ...items.slice(i + 1)]);
    }
    : undefined;

  return holdScope(hold, (
    <div
      className={[s.list, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={ariaLabel}
      ref={drag.containerProps.ref}
    >
      {items.map((item, i) => {
        const kind = getOwn(kinds, item.kind);
        const side = dropSide(targetIndex, i, items.length);
        return (
          <EffectCard
            key={item.id}
            cardRef={kept.rowRef(item.id)}
            numberRef={refIn(numbers.current, item.id)}
            removeRef={refIn(removes.current, item.id)}
            item={item}
            index={i}
            kind={kind}
            kinds={kindList}
            color={kind ? css(tintSource(kind.color)) : undefined}
            open={selected === item.id}
            dragging={draggedIds?.includes(item.id) ?? false}
            drop={side}
            onGripDown={held ? undefined : drag.rowProps(item.id, i).onPointerDown}
            onToggleOpen={() => onSelectionChange?.(selected === item.id ? null : item.id)}
            onKeyDown={(e) => nudge(e, item, i)}
            onPatch={(next) => patch(item.id, next)}
            onSolo={() => solo(item.id)}
            onDuplicate={duplicate && (() => duplicate(item, i))}
            onRemove={removable ? () => remove(item) : undefined}
            renamable={renamable}
            headerEnd={renderHeaderEnd?.(item)}
          >
            {selected === item.id ? renderBody?.(item) : undefined}
          </EffectCard>
        );
      })}
    </div>
  ));
}

/** A ref that keeps `map`'s entry for `id` on the element it is attached to. */
function refIn(map: Map<string, HTMLElement>, id: string): (el: HTMLElement | null) => void {
  return (el) => {
    if (el) map.set(id, el);
    else map.delete(id);
  };
}
