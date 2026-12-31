import { formatShortcut } from '@weasel-js/gestures';
import { type MenuItemEntry, withLinks } from '@weasel-js/menu';
import type { PrefIcon } from '@weasel-js/prefs-schema';
import { ActionDisabledReason } from '@weasel-js/routing';
import { useCommand } from '@weasel-js/routing/react';
import { navigateMenuLink } from '@weasel-js/ui/components/Menu';
import { useMemo } from 'react';
import { MARKS_COMMAND, takesMarks } from '../annotations/records/labMarks';
import {
  type LabChromeContext,
  type LabContribution,
  type LabHeaderItem,
  useLabChromeContext,
} from '../chrome';
import {
  type HeaderMenuRow,
  headerMenuRows,
  labMenuEntryCommandId,
} from '../chrome/headerMenuEntries';
import { labItemCommandId } from '../chrome/labTypes';
import type { ToolbarMenuItem } from '../chrome/types';
import type { LabMode } from '../state/types';
import { useLabContext } from './LabContext';
import { MODES } from './labModes';

/**
 * Registers the lab header's commands on the lab's actions registry: add a
 * trial per instrument, the color modes, the Marks switch in a lab whose
 * instruments take marks, each header item contribution, and each row of a header menu contribution.
 * The header's buttons stay as they are; these are the same operations by id.
 */
export function LabCommands({
  contributions,
  addTrial,
  root = null,
}: {
  contributions: readonly LabContribution[];
  addTrial: boolean;
  /** An element of the lab: a row's link opens in the window it is drawn in. */
  root?: Element | null;
}) {
  const lab = useLabContext();
  const only = lab.instruments.length === 1;
  return (
    <>
      {addTrial
        ? lab.instruments.map((i) => (
            <AddTrialCommand
              key={i.name}
              name={i.name}
              label={only ? 'Add trial' : (i.title ?? i.name)}
            />
          ))
        : null}
      {MODES.map((m) => (
        <ModeCommand key={m.mode} {...m} />
      ))}
      {takesMarks(lab.instruments) ? <MarksCommand /> : null}
      {contributions.map((c) => {
        if (c.region !== 'header' || !c.item) return null;
        return c.item.kind === 'menu' ? (
          <HeaderMenuCommands key={c.id} id={c.id} item={c.item} root={root} />
        ) : (
          <HeaderItemCommand key={c.id} id={c.id} item={c.item} />
        );
      })}
    </>
  );
}

function AddTrialCommand({ name, label }: { name: string; label: string }) {
  const lab = useLabContext();
  useCommand(`lab.add.${name}`, label, () => lab.addTrial(name));
  return null;
}

function ModeCommand({ mode, label }: { mode: LabMode; label: string }) {
  const lab = useLabContext();
  useCommand(`lab.mode.${mode}`, label, () => lab.setMode(mode), {
    active: () => lab.mode === mode,
  });
  return null;
}

function MarksCommand() {
  const lab = useLabContext();
  useCommand(MARKS_COMMAND, 'Marks', () => lab.setMarks(!lab.marksSwitch), {
    active: () => lab.marksSwitch,
  });
  return null;
}

function HeaderItemCommand({ id, item }: { id: string; item: LabHeaderItem }) {
  const ctx = useLabChromeContext();
  // With keys of its own, the command's bindings say what its shortcut is, a rebound one included.
  const shortcut = item.keys === undefined ? formatShortcut(item.shortcut) : undefined;
  useCommand(labItemCommandId(id), item.label, () => item.onActivate(ctx), {
    icon: item.icon,
    ...(shortcut === undefined ? {} : { shortcut }),
    ...(item.danger ? { grade: 'danger' as const } : {}),
    enabled: () =>
      item.disabled ? (item.disabledReason ?? ActionDisabledReason.NotApplicable) : true,
    ...(item.pressed === undefined ? {} : { active: () => item.pressed === true }),
    ...(item.keys === undefined ? {} : { keys: item.keys }),
  });
  return null;
}

function HeaderMenuCommands({
  id,
  item,
  root,
}: {
  id: string;
  item: ToolbarMenuItem<LabChromeContext>;
  root: Element | null;
}) {
  const rows = headerMenuRows(item, useLabChromeContext());
  return rows.map((row) => {
    const command = labMenuEntryCommandId(id, row.keys);
    return <MenuEntryCommand key={command} id={command} row={row} root={root} />;
  });
}

/** One row's command, refused while the header refuses the row: the row, a submenu holding it, or the menu. It does
 *  what choosing the row in the header does: runs it, then goes to its `href`, in the lab's window. */
function MenuEntryCommand({
  id,
  row,
  root,
}: {
  id: string;
  row: HeaderMenuRow;
  root: Element | null;
}) {
  const { entry } = row;
  const shortcut =
    typeof entry.shortcut === 'string' ? entry.shortcut : formatShortcut(entry.shortcut);
  const linked = useMemo(
    () =>
      withLinks([entry], (href) => navigateMenuLink(root ?? document, href))[0] as MenuItemEntry,
    [entry, root],
  );
  useCommand(id, entry.label, () => linked.run(), {
    ...(entry.icon === undefined ? {} : { icon: entry.icon as PrefIcon }),
    ...(shortcut === undefined ? {} : { shortcut }),
    ...(entry.grade === undefined ? {} : { grade: entry.grade }),
    ...(entry.description === undefined ? {} : { description: entry.description }),
    enabled: () =>
      row.disabled ? (row.disabledReason ?? ActionDisabledReason.NotApplicable) : true,
    ...(entry.checked === undefined ? {} : { active: () => entry.checked === true }),
  });
  return null;
}
