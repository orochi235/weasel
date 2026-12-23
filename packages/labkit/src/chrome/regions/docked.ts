import type { RegionContribution } from '../types';

type Section = Pick<RegionContribution<never>, 'id' | 'item'> & { render?: unknown };

/** Whether a sidebar contribution is drawn in the sidebar, given the ids torn out of it. */
export const isDocked = (c: Section, undocked: readonly string[] | undefined): boolean =>
  c.render !== undefined || (c.item !== undefined && !undocked?.includes(c.id));
