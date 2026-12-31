import type { ReadonlyModeRegistry } from '@weasel-js/modes';
import { useKeybindings } from 'tools/useKeybindings';
import type { ToolsApi } from '../../tools/overlayBinding';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { SurfaceContribution } from '../extension/surfaceContribution';
import { useContributionRoles, type VersionCheck } from './useContributionRoles';

/**
 * Runs `useKeybindings`, whose `tool.activate` / `tool.resetToDefault`
 * registrations land in this canvas's scope (`tool.offhand` comes from
 * `useContributions`).
 *
 * Two calls: the hook snapshots the active tool for Escape-returns-to-default
 * when it is first enabled, so the internal and consumer-supplied `ToolsApi`
 * each need their own instance and the hook count has to stay stable across
 * the takeover branch.
 */
export function useToolKeybindings({
  internalTools,
  toolsTakeover,
  surface,
  enableKeybindings,
  modes,
  canvasApi,
  versionCheck,
}: {
  internalTools: ToolsApi;
  toolsTakeover?: ToolsApi;
  /** The surface's own entries installed beside a takeover. */
  surface?: readonly SurfaceContribution[];
  enableKeybindings: boolean;
  modes?: ReadonlyModeRegistry;
  canvasApi: CanvasExtensionApi | null;
  versionCheck?: VersionCheck;
}): void {
  useKeybindings(internalTools, {
    enabled: !toolsTakeover && enableKeybindings,
    modes,
  });
  useKeybindings(toolsTakeover ?? internalTools, {
    enabled: !!toolsTakeover && enableKeybindings,
    modes,
  });
  // Entry-owned roles live here and not in the tool hooks because the hooks
  // run above the provider. Not gated on `enableKeybindings` — these back
  // wheel and pointer bindings too, not just keys.
  useContributionRoles(toolsTakeover ?? internalTools, canvasApi, versionCheck, surface);
}
