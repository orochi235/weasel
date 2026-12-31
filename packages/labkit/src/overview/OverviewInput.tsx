import { type Tool, type ViewApi } from '@weasel-js/core';
import {
  ActionsProvider,
  ActiveToolContextProvider,
  DepRegistryProvider,
  useActionsRegistry,
  useDepSource,
  useGestureDispatcher,
} from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { viewScreenToWorld, type View } from '@weasel-js/geom';
import {
  createMinimapCenterAction,
  createMinimapPanAction,
  MINIMAP_CENTER_ACTION_ID,
  MINIMAP_PAN_ACTION_ID,
} from '@weasel-js/minimap';
import { type RefObject, useEffect, useMemo } from 'react';
import { type CameraContextValue, usePublishPointer } from '../canvas/CameraInput';
import { clientToHost, hostBox } from '../canvas/hostBox';

const OVERVIEW_INPUT: Tool = {
  id: 'overview',
  eligibility: { always: true },
  bindings: [
    {
      spec: { kind: 'pointerDown' },
      actionId: MINIMAP_CENTER_ACTION_ID,
      opts: { id: 'overview.pointerDown' },
    },
    { spec: { kind: 'drag' }, actionId: MINIMAP_PAN_ACTION_ID, opts: { id: 'overview.drag' } },
  ],
};
const TOOLS_BY_ID: ReadonlyMap<string, Tool> = new Map([[OVERVIEW_INPUT.id, OVERVIEW_INPUT]]);
const CHANNELS = { wheel: false, pinch: false, contextMenu: false, ingest: false } as const;

/** Props for {@link OverviewInput}. */
export interface OverviewInputProps {
  boxRef: RefObject<HTMLDivElement | null>;
  fit: View;
  camera: CameraContextValue;
  /** The view id the overview publishes the pointer over it under. */
  viewId: string;
}

/**
 * The overview's input, on a dispatcher of its own: its actions and deps are
 * isolated from the trial's, its pointer store is shared with it.
 */
export function OverviewInput(props: OverviewInputProps) {
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <ActiveToolContextProvider>
          <OverviewDispatch {...props} />
        </ActiveToolContextProvider>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

function OverviewDispatch({ boxRef, fit, camera, viewId }: OverviewInputProps) {
  const registry = useActionsRegistry();
  const fitRef = useLatest(fit);
  const root = camera.view;
  useDepSource('rootView', () => root as ViewApi);

  useEffect(() => {
    if (!registry) return;
    const offs = [
      registry.register(createMinimapCenterAction()),
      registry.register(createMinimapPanAction()),
    ];
    return () => {
      for (const off of offs) off();
    };
  }, [registry]);

  const clientToLocal = useMemo(
    () => (cx: number, cy: number) => {
      const local = clientToHost(hostBox(boxRef.current), cx, cy);
      return local && viewScreenToWorld(fitRef.current, local);
    },
    [boxRef, fitRef],
  );

  useGestureDispatcher({
    canvasRef: boxRef,
    // Always present: `OverviewInput` mounts the provider directly above.
    actions: registry as NonNullable<typeof registry>,
    entriesById: TOOLS_BY_ID,
    clientToWorld: clientToLocal,
    keyboard: false,
    channels: CHANNELS,
  });

  usePublishPointer(boxRef, clientToLocal, camera.frame, viewId);

  // The box sits inside the stage's element, whose own dispatcher, loupe and
  // pointer publisher would otherwise take every event that bubbles out of it.
  // A pinch the stage no longer hears is canceled here, or the browser zooms the page with it:
  // Chrome's comes as a wheel with ctrlKey, Safari's as gesture events.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const stop = (e: Event): void => {
      e.stopPropagation();
      if (e.type.startsWith('gesture') || (e.type === 'wheel' && (e as WheelEvent).ctrlKey))
        e.preventDefault();
    };
    const kinds = [
      'pointerdown',
      'pointermove',
      'pointerup',
      'click',
      'wheel',
      'dblclick',
      'contextmenu',
      // Safari's trackpad pinch, which the stage's dispatcher reads as a zoom.
      'gesturestart',
      'gesturechange',
      'gestureend',
    ];
    for (const k of kinds) el.addEventListener(k, stop, { passive: false });
    return () => {
      for (const k of kinds) el.removeEventListener(k, stop);
    };
  }, [boxRef]);

  return null;
}
