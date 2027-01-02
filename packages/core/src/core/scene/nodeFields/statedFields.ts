import type { UnitScope } from '@weasel-js/quantity';
import type { NodeClip } from '../types';
import type { PageInfo, PageRunInfo } from '../../pages/pageNodes';
import type { NodeLod } from '../nodeState/nodeLod';

/** The plain optional fields a node or an `AddNodeSpec` may state. */
export interface StatedNodeFields {
  pickable?: boolean;
  scrollWithParent?: boolean;
  hidden?: boolean;
  locked?: boolean;
  units?: UnitScope;
  clip?: NodeClip;
  consumesChildren?: boolean;
  page?: PageInfo;
  pageRun?: PageRunInfo;
  lod?: NodeLod;
}

/** The plain optional fields of a node or spec as a spread for `scene.add`:
 *  each present only when stated, so an unstated one keeps the scene's
 *  default, and a flag states only its value off its default: `false` for
 *  `pickable` and `scrollWithParent`, `true` for the rest. What a copy of a node carries over
 *  besides its kind, layer, pose, data and functions. */
export function statedFields(
  n: StatedNodeFields & { kind?: string },
  /** What each object-valued field becomes: `detach` for a copy the reader owns. */
  copy: <T>(value: T) => T = (v) => v,
): StatedNodeFields {
  const out: StatedNodeFields = {};
  if (n.pickable === false) out.pickable = false;
  if (n.scrollWithParent === false) out.scrollWithParent = false;
  if (n.hidden === true) out.hidden = true;
  if (n.locked === true) out.locked = true;
  if (n.units !== undefined) out.units = copy(n.units);
  if (n.clip !== undefined) out.clip = copy(n.clip);
  if (n.consumesChildren === true) out.consumesChildren = true;
  if (n.page !== undefined) out.page = copy(n.page);
  if (n.pageRun !== undefined) out.pageRun = copy(n.pageRun);
  if (n.lod !== undefined) out.lod = copy(n.lod);
  return out;
}
