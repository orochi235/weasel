import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { imeKey, stepStop } from '@weasel-js/ui-input';
import { actionItemShortcuts, actionItemTitle, dynamicActionId, type ActionItem } from '@weasel-js/routing';
import { useSelectionContext } from '@weasel-js/routing/react';
import { Dialog } from '../Dialog';
import { useAppearance } from '../appearance';
import { PrefsDialog } from '../Prefs/form/PrefsDialog';
import { useActionSettings } from '../ActionSettings/useActionSettings';
import { DEFAULT_REASON_LABELS, reasonLabel } from '../ActionBar/reasonLabels';
import { KeySequence, ShortcutKeys } from '../Keycaps';
import { keyLegendFromKey } from '@weasel-js/gestures';
import { describeSelection } from './selectionSummary';
import { paletteRowKey, usePaletteItems, type PaletteItems } from './usePaletteItems';
import styles from './CommandPalette.module.css';

/** The entry's own `shortcut` text when it has one, else every shortcut it answers to, as chip groups. An entry can be
 *  bound more than once — Bring to Front has two — so each binding gets its
 *  own group rather than one being picked as canonical. */
function ShortcutChips({ item }: { item: ActionItem }) {
  const shortcuts = actionItemShortcuts(item);
  if (typeof shortcuts === 'string') return <span className={styles.shortcutText}>{shortcuts}</span>;
  if (shortcuts.length === 0) return null;
  return (
    <span className={styles.shortcuts}>
      {shortcuts.map((s) => (
        <ShortcutKeys key={`${s.leader?.map((l) => l.label).join('|')}|${s.key}|${s.mod}|${s.alt}|${s.shift}`} shortcut={s} />
      ))}
    </span>
  );
}

const HINTS = [
  { keys: [keyLegendFromKey('ArrowUp'), keyLegendFromKey('ArrowDown')], label: 'navigate' },
  { keys: [keyLegendFromKey('Enter')], label: 'run' },
  { keys: [keyLegendFromKey('Escape')], label: 'close' },
];

/** How much is selected, when known, and the keys the palette answers to. */
function PaletteFooter({ selection }: { selection: string | null }) {
  return (
    <>
      {selection && <span className={styles.selection}>{selection}</span>}
      {HINTS.map((h) => (
        <span className={styles.hint} key={h.label}>
          <KeySequence keys={h.keys} joins="none" variant="inverse" />
          {h.label}
        </span>
      ))}
    </>
  );
}

/** Props for {@link CommandPalette}. */
export interface CommandPaletteProps {
  open: boolean;
  /** The palette asks to close, after running an entry or on Escape, as `Dialog`'s does. */
  onOpenChange: (open: boolean) => void;
  /** Override the default symbolic-reason → display-string map. */
  reasonLabels?: Record<string, string>;
}

interface PaletteListProps {
  id: string;
  items: PaletteItems;
  highlight: number;
  reasonLabels: Record<string, string>;
  onHighlight(idx: number): void;
  onRun(item: ActionItem): void;
}

function PaletteList({ id, items, highlight, reasonLabels, onHighlight, onRun }: PaletteListProps) {
  const listRef = useRef<HTMLUListElement>(null);
  // Keyed on the list too: a new query can keep the index while the list scrolled away from it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `items.filtered` is a trigger, not a read: see above.
  useEffect(() => {
    listRef.current?.querySelector<HTMLLIElement>(`li[data-idx="${highlight}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [highlight, items.filtered]);
  // A scroll slides rows under a still pointer and the browser reports them entered; only a real move picks one.
  const pointerAt = useRef<{ x: number; y: number } | null>(null);
  const onPointerMove = (idx: number, e: ReactMouseEvent) => {
    const at = pointerAt.current;
    if (at && at.x === e.screenX && at.y === e.screenY) return;
    pointerAt.current = { x: e.screenX, y: e.screenY };
    onHighlight(idx);
  };

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA in HTML allows `listbox` on a `ul`.
    <ul ref={listRef} id={id} className={styles.list} role="listbox" aria-label="Actions">
      {items.filtered.map((item, idx) => (
        <PaletteRow
          key={paletteRowKey(item)}
          id={`${id}-${idx}`}
          idx={idx}
          item={item}
          items={items}
          highlighted={idx === highlight}
          reasonLabels={reasonLabels}
          onPointerMove={onPointerMove}
          onRun={onRun}
        />
      ))}
    </ul>
  );
}

interface PaletteRowProps extends Pick<PaletteListProps, 'items' | 'reasonLabels' | 'onRun'> {
  onPointerMove(idx: number, e: ReactMouseEvent): void;
  id: string;
  idx: number;
  item: ActionItem;
  highlighted: boolean;
}

/** One entry: its title, the tag that found it, why it cannot run or else what it does, and its shortcut. */
function PaletteRow({ id, idx, item, items, highlighted, reasonLabels, onPointerMove, onRun }: PaletteRowProps) {
  const { enabled, reason: code } = items.enabledOf(item);
  const reason = code ? reasonLabel(code, reasonLabels) : undefined;
  const hint = reason ?? item.description;
  const tag = items.tagOf(item);
  const appearance = useAppearance({ grade: item.grade });
  const cls = [
    styles.row,
    highlighted ? styles.rowActive : '',
    enabled ? '' : styles.rowDisabled,
  ].filter(Boolean).join(' ');
  // The combobox's input keeps focus and answers the keys, naming this row with `aria-activedescendant`.
  return (
    // biome-ignore lint/a11y/useFocusableInteractive: focus stays in the combobox's input, as above.
    // biome-ignore lint/a11y/useKeyWithClickEvents: the input's Enter runs the highlighted row.
    <li
      id={id}
      data-idx={idx}
      // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: ARIA in HTML allows `option` on an `li`.
      role="option"
      aria-selected={highlighted}
      aria-disabled={!enabled}
      aria-description={hint}
      {...appearance}
      className={cls}
      onMouseMove={(e) => { if (enabled) onPointerMove(idx, e); }}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => { if (e.button === 0) onRun(item); }}
      title={hint}
    >
      <span className={styles.label}>{actionItemTitle(item)}</span>
      <span className={styles.details}>
        {tag !== undefined && <span className={styles.tag}>{tag}</span>}
        {!enabled && reason && <span className={styles.reason}>{reason}</span>}
        <ShortcutChips item={item} />
      </span>
    </li>
  );
}

function defaultHighlight(items: PaletteItems, key: string | null, pickedAt: number) {
  if (pickedAt >= 0) return { key: null, index: pickedAt };
  const found = key === null ? -1 : items.filtered.findIndex((item) => paletteRowKey(item) === key && items.enabledOf(item).enabled);
  const index = found >= 0 ? found : items.filtered.findIndex((item) => items.enabledOf(item).enabled);
  const item = items.filtered[index];
  return { key: item ? paletteRowKey(item) : null, index: Math.max(0, index) };
}

function paletteKey(
  e: ReactKeyboardEvent<HTMLInputElement>, move: (direction: 1 | -1) => void, run: () => void,
) {
  if (imeKey(e.nativeEvent)) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    move(e.key === 'ArrowDown' ? 1 : -1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    run();
  }
}

/**
 * A dialog that lists every action registered with the surrounding
 * `<ActionsProvider>`, filters by label or tag, and runs the chosen one. The host
 * owns `open`. The list and each row's enabled state follow the active action scope while open. Running an entry
 * rereads its state so a live refusal leaves the palette open and shows its reason. A row found by a tag
 * and not its label names that tag beside the label. An entry whose action carries
 * settings opens their form in a dialog rather than running bare. With a `<SelectionContextProvider>`
 * in scope the footer says how much is selected.
 */
export function CommandPalette({ open, onOpenChange, reasonLabels }: CommandPaletteProps) {
  const selectionCtx = useSelectionContext();
  const [query, setQuery] = useState('');
  // The `paletteRowKey` of the entry a key or the pointer picked; until then, or once it leaves the list, the first
  // enabled one.
  const [picked, setPicked] = useState<string | null>(null);
  const [defaultKey, setDefaultKey] = useState<string | null>(null);
  // An entry carrying settings, whose form opens once the host has closed the palette; reopening it drops the form.
  const [settingsOf, setSettingsOf] = useState<ActionItem | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setPicked(null);
      setDefaultKey(null);
      setSettingsOf(null);
    }
  }
  const settings = useActionSettings(settingsOf ?? undefined);
  const items = usePaletteItems(open, query);
  const { registry, filtered } = items;

  const pickedAt = picked === null ? -1 : filtered.findIndex((i) => paletteRowKey(i) === picked);
  if (picked !== null && pickedAt < 0) setPicked(null);
  const fallback = defaultHighlight(items, defaultKey, pickedAt);
  if (fallback.key !== defaultKey) setDefaultKey(fallback.key);
  const highlight = pickedAt >= 0 ? pickedAt : fallback.index;
  const pick = (idx: number) => {
    const item = filtered[idx];
    setPicked(item ? paletteRowKey(item) : null);
  };

  const moveHighlight = (dir: 1 | -1): void => {
    // A listbox's arrows land on a disabled row too, so its reason reads where the highlight is.
    const next = stepStop(filtered, highlight, dir);
    if (next !== null) pick(next);
  };

  const run = (item: ActionItem) => {
    if (!items.admit(item).enabled) return;
    onOpenChange(false);
    if (item.action.settings) {
      setSettingsOf(item);
      return;
    }
    queueMicrotask(() => {
      registry?.trigger(dynamicActionId(item.action.id), item.params);
    });
  };

  const headerText = describeSelection(selectionCtx);
  const listId = useId();

  return (
    <>
      {settingsOf && settings && !open && (
        <PrefsDialog
          {...settings}
          open
          onOpenChange={(next) => { if (!next) setSettingsOf(null); }}
          title={settings.schema.name || actionItemTitle(settingsOf)}
          layout="list"
        />
      )}
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        dismissable
        title="Commands"
        showCloseButton={false}
        className={styles.palette}
        bodyClassName={styles.body}
        footer={<PaletteFooter selection={headerText} />}
      >
        <input
          className={styles.input}
          type="text"
          placeholder="Search actions…"
          aria-label="Search actions"
          role="combobox"
          aria-expanded={filtered.length > 0}
          aria-controls={filtered.length > 0 ? listId : undefined}
          aria-activedescendant={filtered.length > 0 ? `${listId}-${highlight}` : undefined}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPicked(null); setDefaultKey(null); }}
          onKeyDown={(e) => paletteKey(e, moveHighlight, () => {
            const item = filtered[highlight];
            if (item) run(item);
          })}
          spellCheck={false}
          autoComplete="off"
          autoFocus
        />
        {!registry ? (
          <div className={styles.empty}>No actions available.</div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>No matching actions.</div>
        ) : (
          <PaletteList
            id={listId}
            items={items}
            highlight={highlight}
            reasonLabels={reasonLabels ?? DEFAULT_REASON_LABELS}
            onHighlight={pick}
            onRun={run}
          />
        )}
      </Dialog>
    </>
  );
}
