/**
 * Registers a set of actions for input over a host element, and mounts the gesture dispatcher there when no camera
 * already has one. When the host is a camera's own element (`<CanvasStack>`, `<Stage>`) the actions join that
 * camera's registry, whose dispatcher already listens there; on any other host, inside a camera or not, they get a
 * dispatcher of their own, in an input scope of their own.
 *
 * Of the dispatcher's element channels only `hover` and `wheel` are on, and `pointer` only when asked for: `pointer`
 * opens a gesture on every press and captures the pointer, taking clicks from the content under the host;
 * `contextMenu` suppresses the native menu unconditionally and `ingest` makes the host a file-drop target.
 */
import type { Action, ActionsRegistry, Tool } from '@weasel-js/routing';
import { InputScope, useActionsRegistry, useGestureDispatcher } from '@weasel-js/routing/react';
import { type RefObject, useContext, useEffect, useState } from 'react';
import { requestCameraPointer } from './cameraPointerDemand';
import { CameraContext, type CameraContextValue } from './cameraScope';

/** Props for `<HostActions>`. */
export interface HostActionsProps {
  /** The element the dispatcher listens on. */
  hostRef: RefObject<HTMLElement | null>;
  /** Registered while mounted; pass a stable list. */
  actions: readonly Action[];
  /** Whether a press on the host is the actions' to take. Default false. */
  pointer?: boolean;
  /** On a dispatcher of the host's own, whether a wheel that landed in a camera nested inside is the actions' to
   *  take first, asked per wheel. Omitted, the camera has it first. */
  wheelFirst?: () => boolean;
  /** Told the registry the actions join, and whether it is a camera's, while they are registered. */
  onRegistry?: (registry: ActionsRegistry, onCamera: boolean) => (() => void) | undefined;
}

const NO_TOOLS: ReadonlyMap<string, Tool> = new Map();
const CHANNELS = { pointer: false, hover: true, contextMenu: false, ingest: false } as const;
const POINTER_CHANNELS = { ...CHANNELS, pointer: true } as const;

/** Registers `actions` on `registry` while mounted, then tells `onRegistry`, so the callback finds them there. */
function useRegistered(
  registry: ActionsRegistry,
  actions: readonly Action[],
  onRegistry: HostActionsProps['onRegistry'],
  onCamera: boolean,
): void {
  useEffect(() => {
    const offs = actions.map((a) => registry.register(a));
    const offRegistry = onRegistry?.(registry, onCamera);
    return () => {
      for (const off of offs) off();
      offRegistry?.();
    };
  }, [registry, actions, onRegistry, onCamera]);
}

/** On the camera's own element: the actions join its registry and nothing else, since a dispatcher mounted here,
 *  even a disabled one, would publish deps over the live one's. */
function CameraJoin({
  actions,
  onRegistry,
  pointer,
  registry,
}: HostActionsProps & { registry: ActionsRegistry }) {
  useRegistered(registry, actions, onRegistry, true);
  useEffect(() => (pointer ? requestCameraPointer(registry) : undefined), [pointer, registry]);
  return null;
}

/** A dispatcher of the host's own, in the host's own scope's registry, so two hosts under one provider do not stack
 *  their actions on one id. It hears only its own actions: input none of them binds goes on to the camera around. */
function OwnDispatch(props: HostActionsProps) {
  const registry = useActionsRegistry();
  if (!registry) return null;
  return <HostDispatch {...props} registry={registry} />;
}

function HostDispatch({
  hostRef,
  actions,
  pointer = false,
  onRegistry,
  registry,
  wheelFirst,
}: HostActionsProps & { registry: ActionsRegistry }) {
  useRegistered(registry, actions, onRegistry, false);
  useGestureDispatcher({
    canvasRef: hostRef,
    actions: registry,
    entriesById: NO_TOOLS,
    channels: pointer ? POINTER_CHANNELS : CHANNELS,
    hears: 'own',
    wheelFirst,
  });
  return null;
}

/** Whether `hostRef` holds the camera's own element, read after each commit, once every ref is attached; `null`
 *  until the first, so nothing registers on the camera for a host that turns out not to be its element. A host that
 *  is missing is never the camera's, even when the camera's element is missing too. */
function useOnCameraElement(
  hostRef: RefObject<HTMLElement | null>,
  camera: CameraContextValue | null,
): boolean | null {
  const [on, setOn] = useState<boolean | null>(camera === null ? false : null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- every commit: the ref keeps its identity while the element under it changes, and an unchanged answer sets no state
  useEffect(() => {
    const host = hostRef.current;
    setOn(camera !== null && host !== null && host === camera.element());
  });
  return on;
}

/** Routes `actions` for input over `hostRef`, through the camera there or a dispatcher of their own. With no
 *  registry in scope it renders nothing rather than registering actions that could never fire. */
export function HostActions(props: HostActionsProps) {
  const registry = useActionsRegistry();
  const camera = useContext(CameraContext);
  const onCamera = useOnCameraElement(props.hostRef, camera);
  if (!registry || onCamera === null) return null;
  // A camera provided without its registry dispatches from the one in scope.
  if (onCamera) return <CameraJoin {...props} registry={camera?.registry ?? registry} />;
  return (
    <InputScope>
      <OwnDispatch {...props} />
    </InputScope>
  );
}
