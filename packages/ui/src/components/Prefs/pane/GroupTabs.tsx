import { type ReactNode, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from '../../Tabs';
import { offTitle } from './offTitle';

/** One group in a {@link GroupTabs} strip. */
export interface GroupTab {
  id: string;
  name: string;
  /** The group's rows, drawn while its tab is the one open. */
  content: ReactNode;
  /** The group's `enableIf` turns it off, and its name dims as a heading's does. The tab still opens. */
  disabled?: boolean;
  /** Extra attributes for the tab, and for the panel while this tab is open. An `id` among them is ignored: the
   *  tab's own `id` is what the strip opens it by. */
  attrs?: Record<string, string | boolean | undefined> & { inert?: boolean };
  panelAttrs?: Record<string, string | boolean | undefined> & { inert?: boolean };
}

/** Props for `<GroupTabs>`. */
export interface GroupTabsProps {
  tabs: readonly GroupTab[];
  /** `id` of the open tab, when the owner holds it. Unset, the strip keeps its own and starts on the first. */
  picked?: string;
  onPick?(id: string): void;
  className?: string;
}

/**
 * Sibling groups drawn `as: 'tab'`: one strip of their names over the rows of the one picked. What every surface
 * that draws a schema's groups uses, so a run of tabs reads the same in a form, a properties panel and a lab.
 * With no tabs it draws nothing.
 */
export function GroupTabs({ tabs, picked, onPick, className }: GroupTabsProps) {
  const [own, setOwn] = useState(tabs[0]?.id);
  // A tab gone since it was picked falls back to the first still here.
  const open = tabs.find((t) => t.id === (picked ?? own)) ?? tabs[0];
  // The fallback becomes the pick, so the gone tab coming back does not take the reader off it.
  if (picked === undefined && own !== open?.id) setOwn(open?.id);
  if (open === undefined) return null;
  return (
    <Tabs
      className={className}
      selectedKey={open.id}
      onSelectionChange={(key) => {
        if (picked === undefined) setOwn(String(key));
        onPick?.(String(key));
      }}
    >
      <TabList aria-label="Groups">
        {tabs.map((t) => <Tab key={t.id} {...t.attrs} id={t.id}>{offTitle(t.name, t.disabled === true)}</Tab>)}
      </TabList>
      <TabPanel key={open.id} {...open.panelAttrs} id={open.id}>{open.content}</TabPanel>
    </Tabs>
  );
}
