import { type InstrumentList, TrialIdContext, useLabContext, useTrialState } from '@weasel-js/labkit';
import { type ConfigSchema, configValueAt } from '@weasel-js/labkit/config';
import { useWindowEvent } from '@weasel-js/react';
import { getOwn, setOwn } from '@weasel-js/registry';
import { useContext, useEffect, useRef, useState } from 'react';
import { isClearedKnob, knobDefault, knobPaths, knobsToParams, paramsToKnobs, paramsToPins, reservedParams, sameLeafValue, withoutPins } from '../route/url';
import { routedTrial } from './routedTrial';
import { RouteSyncContext } from './routeSync';
import { readRouteParams, replaceRouteParams, takeRouteFromTrial, useRoute, useRouteRewrite } from './useRoute';

interface KnobSyncProps {
  /** The story the route names. */
  story: string;
  trialId: string;
  schema: ConfigSchema<unknown>;
  config: unknown;
}

/**
 * Keeps one trial's knobs and the URL in step. On mount, and whenever the hash changes under it, the URL's knobs are
 * written over the trial's config, with every leaf the URL could name and does not set returned to its default, and the
 * globals it pins pinned; after that each change to the config is written back to the URL in place, without the pins.
 * A route written for this trial as it stood skips that first read, and so does a move of the routed trial to another
 * one showing the same story: that trial's knobs are its own, so they are written to the URL, not read from it.
 * A route written again for the story it shows has them written to it too.
 */
function KnobSync({ story, trialId, schema, config }: KnobSyncProps) {
  const { setConfig } = useTrialState();
  const sync = useContext(RouteSyncContext);
  const reading = useRef(true);
  const syncedTrial = useRef(trialId);
  const [typed, setTyped] = useState(0);

  useWindowEvent('hashchange', () => {
    reading.current = true;
    setTyped((n) => n + 1);
  });
  // The route still names this story, so this trial's knobs stand: they are written to the URL, never read from it.
  useRouteRewrite(() => {
    takeRouteFromTrial();
    setTyped((n) => n + 1);
  });

  useEffect(() => {
    if (syncedTrial.current !== trialId) {
      syncedTrial.current = trialId;
      reading.current = false;
    }
    if (reading.current && takeRouteFromTrial()) reading.current = false;
    if (reading.current) {
      reading.current = false;
      const params = readRouteParams();
      const knobs = paramsToKnobs(schema, params);
      let wrote = false;
      for (const { path, leaf } of knobPaths(schema)) {
        const target = Object.hasOwn(knobs, path) ? knobs[path] : knobDefault(leaf);
        const current = configValueAt(config, path);
        const shown = current === undefined && !isClearedKnob(config, path, leaf) ? knobDefault(leaf) : current;
        // As the URL writer compares, so a read never skips a value the URL carries and the write back would keep.
        if (sameLeafValue(leaf, shown, target)) continue;
        setConfig(path as never, target as never);
        wrote = true;
      }
      for (const [path, pin] of Object.entries(paramsToPins(schema, params))) {
        if (configValueAt(config, path) === pin) continue;
        setConfig(path as never, pin as never);
        wrote = true;
      }
      // The write comes back as a config change, which runs this again to put it in the URL.
      if (wrote) return;
    }
    const knobs = knobsToParams(schema, config);
    replaceRouteParams((params) => ({ ...knobs, ...withoutPins(reservedParams(params)) }));
    // The config is the trial's for good now, whatever the first read wrote: a trial waiting to seed can.
    sync?.markRead(story, trialId);
  }, [story, sync, trialId, schema, config, setConfig, typed]);

  return null;
}

/**
 * The config a link's `params` give a trial opening on a story of `schema`, nested as a trial's config is: each knob
 * they set and each global they pin. A trial opened with it seeds its state from the linked values.
 */
export function linkedConfig(schema: ConfigSchema<unknown>, params: Readonly<Record<string, string>>): Record<string, unknown> {
  const config: Record<string, unknown> = {};
  for (const [path, value] of Object.entries({ ...paramsToKnobs(schema, params), ...paramsToPins(schema, params) })) {
    const keys = path.split('.');
    let at = config;
    for (const key of keys.slice(0, -1)) {
      let next = getOwn(at, key);
      if (next === null || typeof next !== 'object') setOwn(at, key, (next = {}));
      at = next as Record<string, unknown>;
    }
    setOwn(at, keys.at(-1)!, value);
  }
  return config;
}

/**
 * Ties the knobs of the trial showing the routed story to the URL's params: the focused trial when it shows that
 * story, else the first that does. Waits for the story's schema, since a provisional instrument has no leaves to
 * read the URL against and would otherwise wipe its knobs.
 */
export function RouteKnobs({ instruments, isReady }: { instruments: InstrumentList; isReady: (id: string) => boolean }) {
  const lab = useLabContext();
  const [route] = useRoute();
  if (route === null || !isReady(route)) return null;
  const trial = routedTrial(lab.trials, lab.focusedTrialId, route);
  const schema = instruments.find((instrument) => instrument.name === route)?.config;
  if (!trial || !schema) return null;
  return (
    <TrialIdContext.Provider value={trial.id}>
      <KnobSync key={route} story={route} trialId={trial.id} schema={schema as ConfigSchema<unknown>} config={trial.config} />
    </TrialIdContext.Provider>
  );
}
