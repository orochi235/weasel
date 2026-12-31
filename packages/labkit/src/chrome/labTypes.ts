import type { KeyHeldSpec, KeySpec } from '@weasel-js/gestures';
import type { BindingOptions } from '@weasel-js/routing';
import type { ReactNode } from 'react';
import type { LabContextValue } from '../lab/LabContext';
import type {
  ContributionBase,
  RailItem,
  SidebarSection,
  StatusReadout,
  ToolbarItem,
  ToolbarMenuItem,
  ToolSlotContext,
} from './types';

/**
 * A named position in the lab's own chrome — a box the shell owns, outside any
 * one trial. `header` and `footer` are the shell's two bars, named as
 * `<LabShell>` names them; `palette` is the tool rail down the side of the
 * workspace; `sidebar` is a column of sections left of the tool rail, and
 * `aside` a column of them on the far side of the workspace.
 * `overlay` sits over the trials inside the lab's drawing surface; it takes
 * only the `render` form, and whatever it renders lays itself out.
 */
export type LabRegion = 'header' | 'palette' | 'sidebar' | 'aside' | 'footer' | 'overlay';

/**
 * Everything a lab-level contribution can read and command: the lab's own
 * state and operations, plus the lab's tool slot — which every trial whose
 * instrument declares no tools of its own reflects and writes.
 */
export interface LabChromeContext extends LabContextValue, ToolSlotContext {}

/** `key` with `%` and `/` escaped, so ids joined from such parts with `/` tell every list of parts apart. A key
 *  holding neither reads as written. */
export const commandIdPart = (key: string): string =>
  key.replaceAll('%', '%25').replaceAll('/', '%2F');

/** The id of the lab command a header item contribution registers. */
export const labItemCommandId = (contributionId: string): string =>
  `lab.item.${commandIdPart(contributionId)}`;

/** A gesture the lab's own keys hear: a key pressed or held, alone or with its binding's options. The lab's
 *  dispatcher has no surface under a pointer, so a click, drag or wheel bound to a header command would never run
 *  it; bind those under a canvas instead. */
export type LabKeyGesture =
  KeySpec | KeyHeldSpec | { spec: KeySpec | KeyHeldSpec; opts?: BindingOptions };

/** A header button that is also a lab command, which `keys` can bind. With `keys`, its tooltip shows the key its
 *  command answers to now, a rebound one included, and `shortcut` is for a key bound elsewhere. */
export interface LabHeaderItem<TCtx = LabChromeContext> extends ToolbarItem<TCtx> {
  /** The keys that run it, wherever focus is in the lab but in an editable field, which keeps the keys typed into
   *  it, a Ctrl or Cmd chord included, unless the binding declares `inFields`. */
  keys?: LabKeyGesture | readonly LabKeyGesture[];
}

/**
 * A contribution to the lab's chrome. Shaped as `TrialContribution` is, and
 * merged and suppressed by the same rules, but keyed to the lab's regions and
 * rendered with the lab's context. Supplying `render` instead of `item` draws
 * the contribution's own content in place of what the region would draw from
 * `item`, and `region`, `group`, `start` and `end` still place it, except in
 * `overlay`, which adds no box and lays nothing out.
 *
 * `TCtx` is what the chrome hands a handler. It defaults to `LabChromeContext`,
 * which is what `<Lab>` renders its regions with; a consumer mounting the
 * regions under a bare `<LabShell>` names whatever it passes as `ctx` instead.
 */
export type LabContribution<TCtx = LabChromeContext> =
  | (ContributionBase & {
      region: 'header';
      item: LabHeaderItem<TCtx> | ToolbarMenuItem<TCtx>;
      render?: never;
    })
  | (ContributionBase & { region: 'palette'; item: RailItem<TCtx>; render?: never })
  | (ContributionBase & { region: 'sidebar' | 'aside'; item: SidebarSection; render?: never })
  | (ContributionBase & { region: 'footer'; item: StatusReadout; render?: never })
  | (ContributionBase & {
      region: LabRegion;
      item?: never;
      render: (ctx: TCtx) => ReactNode;
    });
