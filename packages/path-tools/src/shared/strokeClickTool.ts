import { useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import type { IconSpec } from '@weasel-js/icons';
import {
  dynamicActionId, bindingOptionsOf, resolveParams, type Action, type BindingOptions, type GestureBinding,
  type ToolKeybinding, defineTool,
} from '@weasel-js/routing';
import { type RenderLayer, type Tool } from '@weasel-js/core';
import * as groups from '@weasel-js/core/groups';

/** Options for a tool that acts on the stroke under a click. */
export interface StrokeClickToolOptions {
  /** Override the default keybinding. Pass `null` to omit. */
  keybinding?: ToolKeybinding | null;
  /** How far from a stroke a click may land and still reach it, in screen
   *  pixels. Read on every click. Default 6. */
  radiusPx?: number | (() => number);
}

/** What the tool is: its id, label, icon, hook name, the action its click
 *  hands the press to, and its default key. */
export interface StrokeClickToolSpec {
  id: string;
  label: string;
  /** Its presentation's `description`. */
  description?: string;
  icon: IconSpec;
  hookName: string;
  actionId: string;
  keybinding: ToolKeybinding;
}

/** The tool's own extras: actions it registers, bindings beside its click,
 *  an overlay, and what to drop when it is put down. */
export interface StrokeClickExtras {
  actions?: Action[];
  bindings?: GestureBinding[];
  overlay?: RenderLayer<unknown>;
  onDeactivate?: () => void;
}

/** A declarative tool whose click binding, and any extra binding, hands the
 *  press and `radiusPx` to `spec.actionId`. */
export function useStrokeClickTool(
  spec: StrokeClickToolSpec,
  options: StrokeClickToolOptions,
  extras: StrokeClickExtras = {},
): Tool {
  const { keybinding = spec.keybinding } = options;
  const radiusRef = useLatest(options.radiusPx);
  const hasRadius = options.radiusPx !== undefined;
  const { id, label, description, icon, hookName, actionId } = spec;
  return useMemo(() => {
    const radius = () => {
      const r = radiusRef.current;
      return typeof r === 'function' ? r() : r;
    };
    /** `opts` with `radiusPx` added to its own params. */
    const withRadius = <Opts extends BindingOptions>(opts: Opts | undefined) => (hasRadius
      ? { ...opts, params: () => ({ ...resolveParams(opts?.params), radiusPx: radius() }) }
      : opts);
    return defineTool({
      id,
      ...(keybinding ? { keybinding } : {}),
      capabilities: ['shape.create'],
      hookName,
      cursor: 'crosshair',
      presentation: { label, ...(description ? { description } : {}), group: groups.path, icon },
      ...(extras.actions ? { actions: extras.actions } : {}),
      ...(extras.overlay ? { overlay: extras.overlay } : {}),
      ...(extras.onDeactivate ? { onDeactivate: extras.onDeactivate } : {}),
      bindings: [
        // `actionId` and the extras' are the spec's to name, each reading `radiusPx`.
        { spec: { kind: 'click' }, actionId: dynamicActionId(actionId), opts: { id: `${id}.click`, ...(hasRadius ? { params: () => ({ radiusPx: radius() }) } : {}) } },
        ...(extras.bindings ?? []).map((b) => ({ ...b, actionId: dynamicActionId(b.actionId), opts: withRadius(bindingOptionsOf(b)) }) as GestureBinding),
      ],
    });
  }, [id, label, description, icon, hookName, actionId, keybinding, hasRadius, radiusRef, extras.actions, extras.bindings, extras.overlay, extras.onDeactivate]);
}
