import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { attachMenuDismiss, createMenuController, type MenuController, type MenuItemEntry } from '@weasel-js/menu';
import { Button } from '@weasel-js/ui/components/Button';
import s from './MenuDemo.module.css';

/** Every open level of `controller`, drawn by hand. */
function Panels({ controller, dismiss, refocus }: { controller: MenuController; dismiss: () => void; refocus: () => void }) {
  const stack = useSyncExternalStore(controller.subscribe, controller.stack);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.focus();
    return refocus;
  }, [refocus]);
  useEffect(() => attachMenuDismiss<Event>(window, {
    outside: (e) => !(e.target instanceof Node && root.current?.contains(e.target)),
    close: dismiss,
  }), [dismiss]);
  const id = useId();
  const levelId = (level: number) => `${id}-level-${level}`;
  const rowId = (level: number, key: string) => `${id}-${level}-${key}`;
  const deepest = stack.length - 1;
  const at = stack[deepest];
  const activeEntry = at == null ? undefined : controller.entriesAt(deepest)[at];

  return (
    <div
      ref={root}
      className={s.panels}
      role="menu"
      aria-label="File"
      aria-activedescendant={activeEntry ? rowId(deepest, activeEntry.key) : undefined}
      tabIndex={-1}
      onKeyDown={(e) => {
        // `e.repeat` keeps the held Enter that opened the menu from choosing its first row.
        if (controller.key(e.key, 'ltr', e.repeat)) e.preventDefault();
      }}
    >
      {stack.map((highlight, level) => {
        const opener = level === 0 ? undefined : controller.entriesAt(level - 1)[stack[level - 1] ?? -1];
        return (
          <ul
            key={level}
            id={levelId(level)}
            ref={(el) => {
              if (!el) return;
              const r = el.getBoundingClientRect();
              controller.setPanel(level, { x: r.left, y: r.top, width: r.width, height: r.height });
            }}
            onPointerLeave={(e) => controller.hover(level, null, { x: e.clientX, y: e.clientY })}
            className={s.panel}
            role={level === 0 ? 'none' : 'menu'}
            aria-label={opener?.kind === 'submenu' ? opener.label : undefined}
          >
            {controller.entriesAt(level).map((entry, index) => {
              if (entry.kind === 'separator') return <li key={entry.key} role="separator" className={s.separator} />;
              const open = entry.kind === 'submenu' && index === highlight && level < deepest;
              const checked = entry.kind === 'item' ? entry.checked : undefined;
              return (
                <li
                  key={entry.key}
                  id={rowId(level, entry.key)}
                  role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
                  aria-checked={checked}
                  aria-haspopup={entry.kind === 'submenu' ? 'menu' : undefined}
                  aria-expanded={entry.kind === 'submenu' ? open : undefined}
                  aria-owns={open ? levelId(level + 1) : undefined}
                  aria-disabled={'disabled' in entry && entry.disabled ? true : undefined}
                  className={index === highlight ? `${s.row} ${s.at}` : s.row}
                  onPointerMove={(e) => controller.hover(level, index, { x: e.clientX, y: e.clientY })}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (e.button === 0) controller.press(level, index);
                  }}
                >
                  <span className={s.check}>{checked ? '✓' : ''}</span>
                  <span>{entry.label}</span>
                  <span className={s.more}>{entry.kind === 'submenu' ? '›' : ''}</span>
                </li>
              );
            })}
          </ul>
        );
      })}
    </div>
  );
}

export function MenuDemo() {
  const [controller, setController] = useState<MenuController | null>(null);
  const [grid, setGrid] = useState(false);
  const [last, setLast] = useState('—');
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => () => controller?.dispose(), [controller]);
  const dismiss = useCallback(() => setController(null), []);
  // A close that took focus with the menu hands it back; one that sent it elsewhere leaves it there.
  const refocus = useCallback(() => {
    if (document.activeElement === document.body) opener.current?.focus();
  }, []);

  const item = (key: string, label: string): MenuItemEntry => ({ kind: 'item', key, label, run: () => setLast(`chose ${label}`) });
  const open = () => setController(createMenuController({
    entries: [
      item('new', 'New'),
      item('open', 'Open…'),
      { kind: 'separator', key: 's1' },
      { kind: 'submenu', key: 'export', label: 'Export', entries: [item('png', 'PNG'), item('svg', 'SVG'), item('pdf', 'PDF')] },
      {
        ...item('grid', 'Show grid'),
        checked: grid,
        run: () => {
          setGrid(!grid);
          setLast(`Show grid ${grid ? 'off' : 'on'}`);
        },
      },
      { kind: 'separator', key: 's2' },
      { ...item('delete', 'Delete'), disabled: true },
    ],
    highlightFirst: true,
    onClose: dismiss,
  }));

  return (
    <div className={s.demo}>
      <div className={s.controls}>
        <Button ref={opener} onClick={open} disabled={controller !== null}>Open menu</Button>
        <span className={s.last} aria-live="polite">{last}</span>
      </div>
      {controller && <Panels controller={controller} dismiss={dismiss} refocus={refocus} />}
    </div>
  );
}
