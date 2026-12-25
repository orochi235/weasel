import type { PresetBuildContext } from '@weasel-js/core';
import type { LeaveGroupOptions } from '../actions/group/enterGroup';

/** A group's box on this canvas, as the view a press landed in draws it: what every `group.leave` a preset builds
 *  reads, so the select tool's and the group-entry entry's answer alike. */
export function canvasGroupBoxOf(ctx: Pick<PresetBuildContext, 'pick'>): LeaveGroupOptions['boxOf'] {
  return (id, viewId) => (viewId == null ? ctx.pick.boundsOf(id) : ctx.pick.boundsOf(id, viewId));
}
