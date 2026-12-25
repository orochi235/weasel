import { expect, it } from 'vitest';
import { isStale, seenValues } from '@weasel-js/labkit';
import { ROUTE_BOXES, type RoutingConfig } from './config';
import { ROUTE_MARKS } from './routeMarks';

const CONFIG: RoutingConfig = { style: 'straight', radius: 12, tension: 0.5, side: 'right', stub: 40 };
const TRIAL = { id: 'trial', mount: {}, view: null };

/** Whether a mark made under `made` is stale under `now`, by the levers the target names for each. */
function staleAfter(made: Partial<RoutingConfig>, now: Partial<RoutingConfig>): boolean {
  const keysOf = (config: RoutingConfig) => {
    const [target] = ROUTE_MARKS.targets(ROUTE_BOXES, config, TRIAL);
    return target.positionDependsOn ?? [];
  };
  const [then, later] = [{ ...CONFIG, ...made }, { ...CONFIG, ...now }];
  return isStale(seenValues(then, keysOf(then)), later, keysOf(later));
}

it.each<[string, Partial<RoutingConfig>, Partial<RoutingConfig>, boolean]>([
  ['a straight route and the tension changed', { style: 'straight' }, { style: 'straight', tension: 0.9 }, false],
  ['a straight route and the stub changed', { style: 'straight' }, { style: 'straight', stub: 90 }, false],
  ['a straight route and the style changed', { style: 'straight' }, { style: 'curved' }, true],
  ['a curve and the tension changed', { style: 'curved' }, { style: 'curved', tension: 0.9 }, true],
  ['a curve and the stub changed', { style: 'curved' }, { style: 'curved', stub: 90 }, false],
  ['an elbow and the stub changed', { style: 'elbow' }, { style: 'elbow', stub: 90 }, true],
  ['an elbow and the side changed', { style: 'elbow' }, { style: 'elbow', side: 'top' }, true],
])('for a mark on %s', (_what, made, now, stale) => {
  expect(staleAfter(made, now)).toBe(stale);
});
