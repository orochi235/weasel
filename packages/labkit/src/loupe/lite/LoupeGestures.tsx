/**
 * Registers the loupe's actions through `<HostActions>`, so the aim, the peek key, the wheel and, while the
 * eyedropper is on, the click route the way every other weasel binding does.
 */

import { createLoupeActions, type LoupeInputApi } from '@weasel-js/loupe';
import { isDev } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import type { ActionsRegistry } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { type RefObject, useCallback, useMemo } from 'react';
import { CameraScope } from '../../canvas/cameraScope';
import { HostActions } from '../../canvas/HostActions';

/** Props for `<LoupeGestures>`. */
export interface LoupeGesturesProps {
  /** The element the dispatcher listens on — the same one the lens tracks. */
  hostRef: RefObject<HTMLElement | null>;
  input: LoupeInputApi;
  /** `KeyboardEvent.key` for hold-to-peek, or `null` for no peek binding. */
  peekKey: string | null;
  /** Whether the eyedropper is on, so a press on the host is the loupe's to take. */
  dropping?: boolean;
}

/** The loupes registered on each camera's registry. */
const loupesOn = createPart((_registry: ActionsRegistry) => ({
  active: new Set<{ input: LoupeInputApi }>(),
  warned: false,
}));

function claimSoleLoupe(
  registry: ActionsRegistry,
  onCamera: boolean,
  input: LoupeInputApi,
): (() => void) | undefined {
  if (!onCamera) return undefined;
  const loupes = loupesOn(registry);
  const previous = [...loupes.active].at(-1);
  if (previous && !loupes.warned && isDev()) {
    loupes.warned = true;
    console.warn(
      '[labkit] two loupes in one camera: only the newest aims, peeks and magnifies. Mount one loupe per camera.',
    );
  }
  const entry = { input };
  loupes.active.add(entry);
  if (previous?.input !== undefined && previous.input !== input) {
    previous.input.leave();
    previous.input.setPeeking(false);
  }
  return () => {
    loupes.active.delete(entry);
  };
}

/** The loupe's input, routed: on the camera's dispatcher when its host is the camera's element, and on one of its
 *  own anywhere else, which takes the wheel ahead of a camera nested in the host while the lens is up. */
export function LoupeGestures({ hostRef, input, peekKey, dropping }: LoupeGesturesProps) {
  const actions = useMemo(() => createLoupeActions(input, peekKey), [input, peekKey]);
  const registry = useActionsRegistry();
  const claim = useCallback(
    (scope: ActionsRegistry, onCamera: boolean) => claimSoleLoupe(scope, onCamera, input),
    [input],
  );
  const hostActions = (
    <HostActions
      hostRef={hostRef}
      actions={actions}
      pointer={dropping}
      onRegistry={claim}
      wheelFirst={input.shown}
    />
  );
  return registry ? hostActions : <CameraScope own>{hostActions}</CameraScope>;
}
