import {
  MenuBar,
  type MenuBarProps,
  useMenuBarTitleStates,
} from '@weasel-js/ui/components/MenuBar';
import { useMemo } from 'react';
import { useLabChromeContext } from '../chrome';
import type { LabContribution } from '../chrome/labTypes';
import { useLabCommands } from './LabContext';
import { type LabMenus, labMenuBar } from './labMenus';

/** Props for `LabMenuBar`. */
export interface LabMenuBarProps {
  menus?: LabMenus;
  contributions: readonly LabContribution[];
  addTrial: boolean;
  zoom: boolean;
  /** End the Lab menu with the shortcut sheet's row. */
  shortcuts?: boolean;
}

/** The schema `<LabMenuBar>` draws for `props`. */
function useLabMenuBarSchema({
  menus,
  contributions,
  addTrial,
  zoom,
  shortcuts = false,
}: LabMenuBarProps) {
  const { instruments } = useLabCommands();
  const ctx = useLabChromeContext();
  const declared = menus?.schema;
  return useMemo(
    () =>
      labMenuBar({ instruments, addTrial, zoom, header: contributions, declared, shortcuts, ctx }),
    [instruments, addTrial, zoom, contributions, declared, shortcuts, ctx],
  );
}

/** Which of the lab's menus (`lab`, `view` or a declared one, by key) the menu bar `props` describes draws and
 *  leaves enabled, as the bar itself judges their conditions. */
export function useOfferedLabMenus(props: LabMenuBarProps): ReadonlySet<string> {
  const schema = useLabMenuBarSchema(props);
  const { shown, disabled } = useMenuBarTitleStates(schema, props.menus?.values);
  return new Set([...shown].filter((key) => !disabled.has(key)));
}

/** The lab's menu bar. Its rows run the commands `LabCommands` and `LabZoom` register, so it
 *  must sit inside the lab's actions registry. */
export function LabMenuBar(props: LabMenuBarProps & Pick<MenuBarProps, 'titleFocusRef'>) {
  const { menus } = props;
  const schema = useLabMenuBarSchema(props);
  return (
    <MenuBar
      schema={schema}
      values={menus?.values}
      onChange={menus?.onChange}
      label="Lab menu bar"
      titleFocusRef={props.titleFocusRef}
    />
  );
}
