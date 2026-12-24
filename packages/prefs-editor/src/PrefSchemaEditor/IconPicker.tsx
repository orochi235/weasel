import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useIconVariant } from '@weasel-js/icons/react';
import { useLatest } from '@weasel-js/react';
import { Icon, Input } from '@weasel-js/ui';
import { inlineDirection } from '@weasel-js/ui/roving-tab-index';
import { groupIcons, optionIdFor, pageIndex, stepIndex } from './iconPickerModel';
import s from './IconPicker.module.css';

/** Every registered icon, searchable, to choose one from by qualified name. `value` is the one marked chosen, and
 *  `group` keeps to the glyphs filed under it. */
export function IconPicker({ value, group, onChange }: {
  value: string | undefined;
  group?: string;
  onChange: (next: string) => void;
}) {
  const base = useId();
  const optionId = (ref: string) => optionIdFor(base, ref);
  const { entries: all, state } = useIconVariant('all');
  const entries = group === undefined ? all : all.filter((e) => e.glyph.group === group);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string | undefined>(undefined);
  const list = useRef<HTMLDivElement>(null);
  const groups = groupIcons(entries, query);
  const flat = groups.flatMap((g) => g.entries);
  const current = flat.find((e) => e.ref === active) ?? flat.find((e) => e.ref === value) ?? flat[0];
  // A press picks out a cell already in view, and scrolling would take it from under the pointer.
  const pressed = useRef(false);
  const at = current ? flat.indexOf(current) : -1;
  const bringIntoView = (index: number) => {
    list.current?.querySelectorAll('[role="option"]')[index]?.scrollIntoView?.({ block: 'nearest' });
  };
  const follow = useLatest(() => {
    if (!pressed.current && list.current?.matches(':focus')) bringIntoView(at);
  });
  useEffect(() => follow.current(), [current?.ref, follow]);
  const loading = state === 'loading' || state === 'idle';

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!current) return;
    if (e.key === 'Enter') { e.preventDefault(); onChange(current.ref); return; }
    const cells = [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
    const boxes = cells.map((c) => c.getBoundingClientRect());
    const next = e.key === 'Home' ? 0
      : e.key === 'End' ? flat.length - 1
      : pageIndex(boxes, at, e.key, list.current?.clientHeight ?? 0) ?? stepIndex(boxes, at, e.key, inlineDirection(e.currentTarget));
    if (next === null) return;
    e.preventDefault();
    setActive(flat[next]!.ref);
    bringIntoView(next);
  };

  return (
    <div className={s.picker} onKeyDownCapture={() => { pressed.current = false; }}>
      <Input type="search" aria-label="Search icons" placeholder="Search icons" value={query} onChange={setQuery} autoFocus />
      {loading ? <span className={s.note}>Loading icons…</span>
        : state === 'failed' ? <span className={s.note}>Icons failed to load</span>
        : flat.length === 0 ? <span className={s.note}>No icons found</span>
        : (
          <div ref={list} className={s.list} role="listbox" aria-label="Icons" tabIndex={0}
            aria-activedescendant={current ? optionId(current.ref) : undefined} onKeyDown={onKeyDown}
            onPointerDown={() => { pressed.current = true; }} onPointerCancel={() => { pressed.current = false; }}
            onFocus={() => follow.current()} onBlur={() => { pressed.current = false; }}>
            {groups.map((g) => (
              <div key={g.group} role="group" aria-label={g.group} className={s.group}>
                <div className={s.heading} aria-hidden="true">{g.group}</div>
                <div className={s.grid}>
                  {g.entries.map((e) => (
                    <div key={e.ref} id={optionId(e.ref)} role="option" aria-label={e.ref} title={e.ref}
                      aria-selected={e.ref === value}
                      className={`${s.cell} ${e.ref === value ? s.chosen : ''} ${e.ref === current?.ref ? s.active : ''}`}
                      onClick={() => { setActive(e.ref); onChange(e.ref); }}>
                      <Icon name={e.ref} size={20} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
