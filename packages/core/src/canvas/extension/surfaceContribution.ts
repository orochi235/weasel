/**
 * The canvas's unit of extension: a routing `Contribution` plus the roles only
 * a surface can install — views on it, and whatever else needs the mounted
 * canvas.
 */
import { mergeContributions as mergeRoutingContributions } from '@weasel-js/routing';
import type { DepName, DepSchema } from 'interactions/actions/depTypes/depSchema';
import type { Contribution } from '../../tools/overlayBinding';
import type { CanvasExtensionApi } from './canvasExtension';
import type { CanvasViewProps } from '../subviews/CanvasView';
import type { ViewMarkerProps } from '../../domains/viewports/viewMarker';
import type { View } from '../../core/viewport/view';
import type { KitRequirements } from './kitRequirements';
import type { RenderLayer } from '../../core/layers/render';

/** Reads the surface's deps from inside `SurfaceContribution.attach`. */
export interface ContributionDepReader {
  get<K extends DepName>(name: K): DepSchema[K] | undefined;
  /** Hear that what `get` answers may have changed: a dep sourced, replaced or
   *  removed, or a source's value changed. Returns the unsubscribe. Absent
   *  where the surface has no dep registry. */
  subscribe?(listener: () => void): () => void;
}

/** What {@link SurfaceContribution.beforePaint} and `afterPaint` are handed. */
export interface ContributionFrameCtx {
  /** The frame's timestamp, on `performance.now()`'s clock. Both phases of one
   *  frame see the same value. */
  readonly time: number;
  /** The exact camera when the hook runs, as `api.getView()` answers. Paint can snap its
   *  translation by up to half a device pixel while the camera moves. A layer that
   *  needs the drawn camera can use the view passed to its draw callback. */
  readonly view: View;
  /** Ask for another frame. A hook animating something calls this every frame
   *  it still has work for, and stops calling it to let the loop go idle. */
  requestFrame(): void;
  /** The surface's deps, as `attach` reads them. */
  readonly deps: ContributionDepReader;
}

/**
 * A feature a surface installs in one step. Every role is optional: `bindings`,
 * `actions`, `deps`, `menus`, `watch`, `overlay` and `presentation` from
 * `Contribution`, plus
 * the ones below. Installing it installs every role it declares, and removing
 * it removes them.
 */
export interface SurfaceContribution extends Contribution {
  /** Views this entry adds to the surface, as `<SceneCanvas views>` takes. */
  views?: readonly CanvasViewProps[];
  /** Markers this entry draws, as `<ViewMarker>` elements would. */
  markers?: readonly ViewMarkerProps[];
  /**
   * Layers this entry registers on the mounted canvas, as `registerLayer`
   * would: painted above views by default and, where a layer has `hitTest`, hit-tested
   * as an affordance its bindings can target. Unlike `overlay`, which is only
   * painted, these take presses.
   *
   * Hit testing follows the paint stack from top to bottom. An explicit `layerOrder`
   * can move or omit layers. By default, the last registered is hit first. Layers register in the
   * surface's entry order (registered tools, then `ambient` in array order),
   * and an entry's own in array order. When any entry's list changes, every
   * entry's layers register again, so that order holds however often an entry
   * is rebuilt.
   */
  layers?: readonly RenderLayer<unknown>[];
  /**
   * Runs once the surface mounts; returns its teardown. For what the roles
   * above cannot say — a subscription, a listener on the canvas element.
   *
   * Keyed by the function's identity and the surface it attached to, so a
   * contribution built once (in a `useMemo`, or at module scope) attaches once
   * however often the host re-renders, and moves when the surface's API or dep
   * registry is replaced: torn down on the old one, attached to the new.
   */
  attach?: (api: CanvasExtensionApi, deps: ContributionDepReader) => () => void;
  /**
   * Runs before each paint attempt. Attempts that throw or land no pixels have no
   * `afterPaint`. Both phases receive the same `time` when pixels land. Advance
   * state by `time` instead of counting calls. Hooks run in the order the
   * surface lists its entries (registered tools, then `ambient` in array
   * order), and one that throws is reported and skipped without stopping the
   * frame.
   */
  beforePaint?: (ctx: ContributionFrameCtx) => void;
  /** Runs after a frame's pixels have landed, in the same order as
   *  {@link beforePaint}. A frame that painted nothing runs no `afterPaint`. */
  afterPaint?: (ctx: ContributionFrameCtx) => void;
  /**
   * The kit versions this entry was written against, as semver ranges:
   * `{ core: '^1.7' }`. A mismatch warns in development, or throws where the
   * surface is set to `versionCheck="strict"`.
   */
  requires?: KitRequirements;
}

/**
 * Concatenate contribution bundles into one registry, preserving order. Throws
 * on a duplicate entry id, dep name, view id or marker id — two features
 * answering for the same name is a bug in whichever was added second.
 */
export function mergeContributions<T extends SurfaceContribution>(
  ...bundles: readonly (readonly T[])[]
): T[] {
  const out = mergeRoutingContributions<T>(...bundles);
  claimIds(out, 'view', (entry) => entry.views ?? []);
  claimIds(out, 'marker', (entry) => entry.markers ?? []);
  return out;
}

function claimIds<T extends SurfaceContribution>(
  entries: readonly T[], kind: 'view' | 'marker', of: (entry: T) => readonly { id: string }[],
): void {
  const owners = new Map<string, string>();
  for (const entry of entries) {
    for (const { id } of of(entry)) {
      const owner = owners.get(id);
      if (owner !== undefined) {
        throw new Error(
          `mergeContributions: ${kind} "${id}" is added by both "${owner}" and "${entry.id}". `
          + `${kind === 'view' ? 'View' : 'Marker'} ids are unique per surface; rename one.`,
        );
      }
      owners.set(id, entry.id);
    }
  }
}
