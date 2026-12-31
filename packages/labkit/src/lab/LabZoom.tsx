import { createViewportZoomAction, type ViewApi } from '@weasel-js/core';
import {
  ActionDisabledReason,
  actionShortcuts,
  type Action,
  type ActionsRegistry,
  type ImmediateInvoker,
} from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { formatShortcut } from '@weasel-js/gestures';
import { percent, present } from '@weasel-js/quantity';
import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Icon } from '@weasel-js/ui/components/Icon';
import { useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useStore } from 'zustand/react';
import type {} from '../actionParamSchema';
import type { CameraView } from '../canvas/CameraInput';
import { useZoomRange } from '../canvas/cameraRange';
import { CameraRegistryContext } from '../canvas/cameraRegistry';
import { atScale, viewMiddle } from '../canvas/cameraZoom';
import { icon } from '../icons.gen';
import { LabStoreContext } from '../state/context';
import { drawnView } from '../trial/homeView';
import { LabActions, useInLabActions } from './LabActions';
import { useLabCommandsOptional } from './LabContext';

const ZOOM_ID = 'lab.zoom';

type ZoomKind = 'in' | 'out' | 'reset';

interface KeyBinding {
  spec: {
    kind: string;
    key?: string | readonly string[];
    mods?: { mod?: boolean; shift?: boolean | 'optional' };
  };
  opts?: { id?: string; params?: { kind?: string } };
}

// Core's zoom with only its keys: the wheel and pinch belong to each trial's
// own dispatcher. The clamp is left to the camera, which knows its range.
const BASE = createViewportZoomAction({ min: 1e-9, max: Number.POSITIVE_INFINITY });
const VARIANTS = [
  { key: 'in', label: 'Zoom in', params: { kind: 'in' } },
  { key: 'out', label: 'Zoom out', params: { kind: 'out' } },
  { key: 'reset', label: 'Actual size', params: { kind: 'reset' } },
] as const;
// A trial's camera has no content to fit, so core's Fit Content key is left out with the rest.
const KEY_BINDINGS = (BASE.defaultBinding as KeyBinding[])
  .filter((b) => b.spec.kind === 'key' && VARIANTS.some((v) => v.key === b.opts?.params?.kind))
  .map((b) => ({ ...b, opts: { ...b.opts, id: `${ZOOM_ID}.${b.opts?.params?.kind}` } }));
const BASE_RUN = (BASE.invoker as ImmediateInvoker).run;

/** The focused trial's camera, with the zoom's reset meaning actual size about
 *  the middle of the view. */
function forZoom(camera: CameraView): ViewApi {
  return {
    get: camera.get,
    set: camera.set,
    hostSize: camera.hostSize,
    recenter: () => atScale(camera.get(), 1, viewMiddle(camera)),
  };
}

/**
 * Zoom out, the zoom as a percentage, and zoom in, for whichever trial has the
 * focus. The percentage resets to actual size. They run `lab.zoom` — core's
 * zoom on the focused trial's camera, with its keys Mod+=, Mod+- and Mod+0 —
 * on the lab's actions registry, so the buttons and the keys are one path.
 * It needs a lab's store and commands: a `<Lab>`'s, or a host's own
 * `<LabStoreProvider>` and lab commands, under which it brings an actions
 * registry of its own when no `<LabActions>` is above it. Over a trial with no
 * camera the group stays, disabled, so the header does not reflow as the
 * focus moves.
 */
export function LabZoom() {
  if (useInLabActions()) return <LabZoomControls />;
  return (
    <LabActions>
      <LabZoomControls />
    </LabActions>
  );
}

function LabZoomControls() {
  const registry = useActionsRegistry() as ActionsRegistry;
  const commands = useLabCommandsOptional();
  const cameras = useContext(CameraRegistryContext);
  const storeCtx = useContext(LabStoreContext);
  if (!storeCtx || !commands) {
    throw new Error("[labkit] <LabZoom> needs a lab's store and commands: mount it inside <Lab>");
  }
  const { focusedTrialId } = commands;

  const camera = useSyncExternalStore(
    cameras?.subscribe ?? noSubscribe,
    () => (cameras && focusedTrialId ? cameras.get(focusedTrialId) : null),
    noCamera,
  );
  const stored = useStore(
    storeCtx.store,
    (s) => s.trials.find((t) => t.id === focusedTrialId)?.view,
  );
  const instrument = useStore(storeCtx.store, (s) => {
    const name = s.trials.find((t) => t.id === focusedTrialId)?.instrumentName;
    return s.instruments?.find((i) => i.name === name);
  });
  // The zoom shown is the zoom drawn: an orbit inside its instrument's limits, as the trial draws it.
  const view = useMemo(
    () => (instrument ? drawnView(instrument, stored) : stored),
    [instrument, stored],
  );
  const zoom = useSyncExternalStore(
    camera?.subscribe ?? noSubscribe,
    () => camera?.zoomOf(view) ?? null,
    noZoom,
  );

  const live = zoom !== null && camera !== null;
  const zoomView = useMemo(() => (camera ? forZoom(camera) : null), [camera]);
  const viewRef = useLatest(live ? zoomView : null);
  const range = useZoomRange(camera);
  // A step that lands within rounding of a limit has reached it.
  const canIn = zoom !== null && range !== undefined && zoom < range.max * (1 - 1e-9);
  const canOut = zoom !== null && range !== undefined && zoom > range.min * (1 + 1e-9);
  // Actual size is there to reset to only in a range that admits 1 and is not one fixed zoom: a camera at 100% can
  // still reset, while one that cannot reach 100%, or cannot zoom at all, would clamp the reset away.
  const canReset =
    zoom !== null &&
    range !== undefined &&
    range.min <= 1 + 1e-9 &&
    range.max >= 1 - 1e-9 &&
    range.max > range.min * (1 + 1e-9);
  // What the buttons and the menu's variants both ask: a step past a limit is one the camera clamps back.
  const reach = useLatest({ in: canIn, out: canOut, reset: canReset } satisfies Record<
    ZoomKind,
    boolean
  >);

  useEffect(() => {
    const action: Action = {
      ...BASE,
      id: ZOOM_ID,
      requires: ['debug'],
      defaultBinding: KEY_BINDINGS as Action['defaultBinding'],
      variants: VARIANTS,
      settings: undefined,
      // The kind a run would take, as core's zoom reads it: a trigger naming no kind zooms in, unless it carries a
      // wheel or pinch sample. A kind this action does not offer, wheel and pinch among them, runs nothing here.
      enabled: (_deps, _at, _carried, params) => {
        const kind =
          params?.kind ??
          (params?.deltaY === undefined && params?.scale === undefined ? 'in' : undefined);
        const steps = viewRef.current !== null && isZoomKind(kind) && reach.current[kind];
        return steps ? true : ActionDisabledReason.NotApplicable;
      },
      invoker: {
        timing: 'immediate',
        run: (deps, params) => {
          const view = viewRef.current;
          if (view) BASE_RUN({ ...deps, view }, params);
        },
      },
    };
    return registry.register(action);
  }, [registry, viewRef, reach]);

  const run = (kind: ZoomKind) => () => {
    registry.trigger(ZOOM_ID, { kind });
  };
  // The keys `lab.zoom` answers to now, so a rebound one reads as rebound.
  const zoomAction = useSyncExternalStore(
    registry.subscribe,
    () => registry.list().find((a) => a.id === ZOOM_ID),
    noAction,
  );
  const hint = (label: string, kind: ZoomKind): string => {
    const keys = zoomAction && formatShortcut(actionShortcuts(zoomAction, { kind })[0]);
    return keys ? `${label} (${keys})` : label;
  };
  const shown = live && zoom !== null ? present(zoom, percent()).text : null;

  return (
    <Bar label="Zoom" roving>
      <Bar.Group aria-label="Zoom">
        <ActionButton
          icon={<Icon name={icon('ui:zoomOut')} size={16} />}
          label="Zoom out"
          tooltip={hint('Zoom out', 'out')}
          disabled={!canOut}
          onPress={run('out')}
        />
        <ActionButton
          label={
            shown
              ? canReset
                ? `Zoom ${shown} — reset to actual size`
                : `Zoom ${shown}`
              : 'Zoom unavailable'
          }
          tooltip={
            !live
              ? 'This trial has no camera'
              : canReset
                ? hint('Actual size', 'reset')
                : `Zoom ${shown}`
          }
          disabled={!canReset}
          onPress={run('reset')}
        >
          <span className="lk-lab-zoom__readout">{shown ?? '–'}</span>
        </ActionButton>
        <ActionButton
          icon={<Icon name={icon('ui:zoomIn')} size={16} />}
          label="Zoom in"
          tooltip={hint('Zoom in', 'in')}
          disabled={!canIn}
          onPress={run('in')}
        />
      </Bar.Group>
    </Bar>
  );
}

const isZoomKind = (kind: unknown): kind is ZoomKind => VARIANTS.some((v) => v.key === kind);

const noSubscribe = (): (() => void) => () => {};
// On a server no camera or action has registered yet: both do so in effects.
const noCamera = (): CameraView | null => null;
const noZoom = (): number | null => null;
const noAction = (): Action | undefined => undefined;
