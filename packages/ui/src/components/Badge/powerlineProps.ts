import { usePowerlineSegment } from '../Powerline/slot';
import type { BadgeProps } from './Badge';
import { BASES } from './bases';
import type { BadgePowerlineBaseParams } from './bases/Powerline';
import type { EdgeCap } from './bases/edgeProfiles';
import { registryEntry } from './registryEntry';

/**
 * The end edge a badge draws, which is the one it reports to its `Powerline`: its `endCap` with no registered `base`
 * of its own; with `base="powerline"`, `baseParams.rightEdge`, else `endCap`; and `'flat'` on any other base, whose
 * outline has no cap.
 */
function drawnEnd({ endCap, base, baseParams }: BadgeProps): EdgeCap | undefined {
  if (registryEntry(BASES, base) === undefined) return endCap;
  if (base === 'powerline') return (baseParams as BadgePowerlineBaseParams | undefined)?.rightEdge ?? endCap;
  return 'flat';
}

/**
 * A badge's props as it draws them: inside a `Powerline`, a badge with no registered `base` of its own takes the
 * powerline base, its start edge from the segment before it and its end from its own `endCap`, and the
 * row's variant and size wherever it sets none. A badge on `base="powerline"` draws its `endCap` as its right edge
 * where its `baseParams` set none. Each reports the end edge it draws, so the next segment starts on it.
 */
export function usePowerlineProps(own: BadgeProps): BadgeProps {
  const { endCap: _endCap, ...props } = own;
  const end = drawnEnd(own);
  const seg = usePowerlineSegment(end);
  if (registryEntry(BASES, props.base) !== undefined) {
    if (props.base !== 'powerline' || end === undefined) return props as BadgeProps;
    return { ...props, baseParams: { ...(props.baseParams as BadgePowerlineBaseParams | undefined), rightEdge: end } } as BadgeProps;
  }
  if (!seg) return props as BadgeProps;
  return {
    ...props,
    base: 'powerline',
    baseParams: { leftEdge: seg.leftEdge, rightEdge: seg.rightEdge, ...(seg.depth !== undefined && { depth: seg.depth }) },
    variant: props.variant ?? seg.variant,
    size: props.size ?? seg.size,
    className: [seg.className, props.className].filter(Boolean).join(' '),
  } as BadgeProps;
}
