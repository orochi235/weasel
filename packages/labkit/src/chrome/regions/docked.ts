import type { RegionContribution, SidebarSection } from '../types';

type Section = Pick<RegionContribution<never>, 'id' | 'item'> & { render?: unknown };

/** Whether a sidebar contribution can be drawn in a workspace panel: one that draws itself has no section to move,
 *  and a section declared `undockable: false` stays beside its trial, whatever asks to tear it out. */
export const canUndock = (c: Section): boolean =>
  c.render === undefined &&
  c.item !== undefined &&
  (c.item as SidebarSection | null)?.undockable !== false;

/** Whether a sidebar contribution is drawn in the sidebar, given the ids torn out of it. A contribution that cannot
 *  undock is, whatever ids are stored: its record stays, so it returns to its panel once it may undock again. */
export const isDocked = (c: Section, undocked: readonly string[] | undefined): boolean =>
  c.render !== undefined || (c.item !== undefined && (!canUndock(c) || !undocked?.includes(c.id)));
