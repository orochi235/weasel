import { useEffect, type ReactNode } from 'react';
import { createActionDeps, dynamicActionId, resolveSchemaMenu } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { useActionsRegistry, useOptionalDepRegistry } from '@weasel-js/routing/react';
import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import type { MenuEntry } from '@weasel-js/menu';
import { useMenuTrigger } from '../../Menu/useMenuTrigger';
import { ButtonTooltip } from '../../Tooltip/buttonTooltip';
import f from '../../Field/Field.module.css';
import { DockBarContext } from '../../ToolbarDock/dockContext';
import { useBarLead } from '../line/barLeadHandle';
import { useMenuLeast } from '../fold/useMenuLeast';
import { useBarOnce, useInBarLane } from '../fold/barOnce';
import { useMenuWrites, useRedrawOnChange } from './useRedrawOnChange';
import { useRun } from '../../Run';
import { PopFace, popAttrs } from './popFace';
import { useControlAccess, useDisabled } from '../../Disabled';
import { useHeldCallbacks } from '../../Disabled/heldCallbacks';
import s from '../Bar.module.css';


/** Where a bar's menu reads and writes the values its rows show: the bar's own. */
export interface BarMenuSources {
  values: (path: string) => unknown;
  /** Whether the sources disagree at this path. */
  mixedAt?: (path: string) => boolean;
  /** Whether the surface disables the row at this path. */
  disabledAt?: (path: string) => boolean;
  onChange?: (path: string, value: unknown) => void;
  /** Told after a change in an action's settings submenu, which runs the action rather than `onChange`. */
  valuesChanged?: () => void;
  /** The schema an alias in the menu points into. */
  over?: PrefGroup | PrefSection;
}

/** Props for {@link BarMenu}. */
export interface BarMenuProps extends Omit<BarMenuSources, 'valuesChanged'> {
  /** What the button reads, and what names the menu. */
  label: string;
  /** A glyph before the label. */
  icon?: ReactNode;
  /** The button's tooltip. */
  description?: string;
  /** The menu, as a schema `resolveSchemaMenu` walks: resolved each time it opens, so it shows what holds then, and
   *  again while it is open whenever another schema or other `values` are given or the registered actions change. */
  schema: PrefGroup;
  /** Open, as from a pointer, once on mount, leaving focus where it is; a menu with no rows waits for its first. */
  defaultOpen?: boolean;
}

/**
 * A bar's cell for a group drawn `as: 'menu'`: a button that opens the group
 * as the DOM menu the context menu host draws — actions as items, flags as
 * checked items, choices as radio rows, nested groups as submenus. Drawn as a
 * bar of a movable `ToolbarDock`, a grip before the button is its handle. Disabled, it opens nothing; read-only, it
 * opens on rows that change nothing.
 */
export function BarMenu({ label, icon, description, schema, values, mixedAt, onChange, over, disabledAt, defaultOpen }: BarMenuProps) {
  const registry = useActionsRegistry();
  const resolveMenu = useBarMenuResolver();
  const trigger = useMenuTrigger();
  const { side, orientation } = useRun();
  const handle = useBarLead(null);
  const lead = useMenuLeast(trigger.button, orientation === 'vertical');

  const off = useDisabled().disabled;
  // Refused rather than left out, which would drop the rows' values from the menu.
  const write = useHeldCallbacks(useControlAccess())({ onChange }).onChange;
  // Rows resolved while the menu is open call the `onChange` given now, not the one they were resolved with.
  const writeNow = useLatest(write);
  const canWrite = write !== undefined;

  // `defaultOpen` holds until the menu has opened once or the reader has touched it, and never while a bar has
  // it folded out of sight.
  const pending = useBarOnce(defaultOpen === true);

  const [writes, wrote] = useMenuWrites();
  const resolve = () => resolveMenu(schema, {
    values, mixedAt, disabledAt, valuesChanged: wrote,
    ...(write ? { onChange: (path: string, value: unknown) => { writeNow.current?.(path, value); wrote(); } } : {}),
    ...(over ? { over } : {}),
  });
  // A menu whose rows an edit took away was not closed by the reader, so its next row opens it again.
  useRedrawOnChange({ writes, values, schema, over, canWrite, disabledAt, mixedAt }, () => {
    if (!trigger.open) return;
    const rows = resolve();
    if (rows.length === 0 && defaultOpen === true) pending.set(true);
    trigger.redraw(rows);
  });
  const showQuiet = useLatest(() => trigger.show(resolve(), 'pointer', true, side));

  // Disabled while open, it closes, as a held BarPopover does: its rows would otherwise stay live. Folded away, it closes
  // too, having no button in sight to open from.
  const { open, close } = trigger;
  const shut = useInBarLane() || off;
  useEffect(() => {
    if (shut && open) close();
  }, [shut, open, close]);

  const retry = useLatest(() => {
    if (!off && pending.pending && showQuiet.current()) pending.set(false);
  });
  useEffect(() => retry.current());
  useEffect(() => registry?.subscribe(() => retry.current()), [registry, retry]);

  return (
    <DockBarContext.Provider value={null}>
      {trigger.anchor}
      {handle && <span ref={lead} className={s.lead} {...handle.attrs}>{handle.content}</span>}
      <ButtonTooltip tip={{ description }}>
        <button
          ref={trigger.button}
          id={trigger.id}
          type="button"
          className={`${f.frame} ${s.popTrigger}`}
          {...popAttrs(icon, orientation)}
          aria-haspopup="menu"
          aria-expanded={trigger.open}
          {...(off ? { 'aria-disabled': true, 'data-disabled': '' } : {})}
          onPointerDown={off ? undefined : trigger.press}
          onClick={(e) => {
            if (off) return;
            pending.set(false);
            trigger.click(e, resolve, side);
          }}
        >
          <PopFace icon={icon} label={label} />
        </button>
      </ButtonTooltip>
      {trigger.portal}
    </DockBarContext.Provider>
  );
}

/** Resolves a menu schema against the nearest actions registry and dep registry, reading and writing through
 *  `sources`: what a bar's menu and a menu bar's title open. */
export function useBarMenuResolver(): (schema: PrefGroup, sources: BarMenuSources) => MenuEntry[] {
  const registry = useActionsRegistry();
  const depReg = useOptionalDepRegistry();
  return (schema, { values, mixedAt, onChange, valuesChanged, over, disabledAt }) => resolveSchemaMenu(schema, {
    actions: () => registry?.list() ?? [],
    depsFor: (action) => (depReg ? createActionDeps(action, depReg) : undefined),
    trigger: (id, params) => registry?.trigger(dynamicActionId(id), params) ?? false,
    begin: (id, params) => registry?.begin(dynamicActionId(id), params) ?? null,
    values,
    mixedAt,
    disabledAt,
    ...(onChange ? { onChange } : {}),
    ...(valuesChanged ? { valuesChanged } : {}),
    ...(over ? { over } : {}),
  });
}
