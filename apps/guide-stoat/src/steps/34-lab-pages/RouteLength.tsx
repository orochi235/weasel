import { measurePath } from '@weasel-js/geom';
import { useTrialState } from '@weasel-js/labkit';
import numeric from '@weasel-js/theme/numeric.module.css';
import type { RoutingConfig } from './config';
import type { RouteState } from './layers';
import { route } from './route';

/** The route's length in world units, for the trial's status strip. A contribution renders inside the trial, so it
 *  reads the trial's state and config, auto levers resolved, as the instrument does. */
export function RouteLength() {
  const { state, config } = useTrialState<RouteState, RoutingConfig>();
  const length = measurePath(route(state.from, state.to, config).path)?.length ?? 0;
  return (
    <output className={`routing-length ${numeric.numeric}`} aria-label="Route length">
      {length.toFixed(0)} px
    </output>
  );
}
