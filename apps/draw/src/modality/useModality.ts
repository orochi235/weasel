/**
 * useModality — bootstraps the mode machine, decoration adapter, and scoping
 * dim for WeaselDraw. Wires them together and exposes the pieces that
 * the app plumbs into <SceneCanvas>.
 */
import { useMemo } from 'react';
import {
  asNodeId,
  hasEditablePath,
  nodeShapesOf,
  createModeDecorationLayer,
  type RenderLayer,
  type Scene,
} from '@weasel-js/core';
import { createMachinePathEditHost, type PathEditStore } from '@weasel-js/path-tools';
import type { History } from '@weasel-js/history';
import {
  createModeDecorations,
  createScopingDim,
  DEFAULT_MODES,
  type ModeDecorations,
  type ModeMachine,
  type ScopingDim,
} from '@weasel-js/modes';
import { useModeMachine } from '@weasel-js/modes/react';
import { drawPrefs } from '../prefs';
import { modeScope } from './modeScope';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface UseModalityReturn {
  machine: ModeMachine;
  decorations: ModeDecorations;
  scopingDim: ScopingDim;
  decorationLayer: RenderLayer<unknown>;
  /** The scene's history, which the mode machine opens its journals on. */
  history: History;
  /** The path being anchor-edited is the path-edit mode's target, read from the machine; the
   *  host holds its selected anchors, and the corner controls read both from it. */
  pathEdit: PathEditStore;
}

// ─── Hook ────────────────────────────────────────────────────────────────────

const journalSoftModes = (): boolean => drawPrefs().get('modes.undo') === 'mode';

/**
 * Bootstrap the mode machine on `scene`, its soft modes journaled as draw's
 * `modes.undo` pref says.
 */
export function useModality(
  scene: Scene<unknown, string, unknown>,
): UseModalityReturn {
  const machine = useModeMachine(scene, { modes: DEFAULT_MODES, journalSoftModes });

  const decorations = useMemo(
    () => createModeDecorations({ registry: machine.registry }),
    [machine.registry],
  );

  const scopingDim = useMemo(
    () =>
      createScopingDim({
        registry: machine.registry,
        getTargetIds: modeScope(machine, scene),
      }),
    [machine, scene],
  );

  // No anchor painter: SceneCanvas's path-editing overlay draws the open path's anchors.
  const decorationLayer = useMemo(() => createModeDecorationLayer(decorations), [decorations]);

  const pathEdit = useMemo(
    () => createMachinePathEditHost(machine, { editable: (id) => hasEditablePath(scene.get(asNodeId(id)), nodeShapesOf(scene)) }),
    [machine, scene],
  );

  return { machine, decorations, scopingDim, decorationLayer, history: scene.history, pathEdit };
}
