import { type RefObject, useLayoutEffect, useRef } from 'react';
import { cssString } from '@weasel-js/registry';
import { createOverrides, type Overrides } from '../frame/cssVars';
import type { FrameSetup } from '../frame/FrameController';
import { createGlobalsTarget } from '../frame/globalsTarget';
import type { StoryGlobals } from '../protocol/messages';
import { changedOverrides } from './cssVars/changedOverrides';
import type { CssOverrides } from './cssVars/overrides';

/** A selector matching only the element carrying `id`, whatever characters it holds. */
export const scopeOf = (id: string) => `[data-fg-host=${cssString(id)}]`;

/** Applies `globals` to the host carrying `hostId` through `setup`; the returned function removes what it styled. */
export function applyGlobalsTo(host: HTMLElement, hostId: string, globals: StoryGlobals, setup: FrameSetup): () => void {
  return applyScopedGlobals(host, scopeOf(hostId), globals, setup);
}

function applyScopedGlobals(
  host: HTMLElement,
  scope: string,
  globals: StoryGlobals,
  setup: FrameSetup,
  onStyled?: () => void,
): () => void {
  const target = createGlobalsTarget(host, scope, onStyled);
  try {
    setup.applyGlobals?.(globals, target);
  } catch (error) {
    target.dispose();
    throw error;
  }
  return () => target.dispose();
}

/**
 * The conditions a host element lives under: its globals target, and its CSS variable overrides rule with the
 * trial's persisted overrides put back and kept in step. Everything is scoped to `hostId`; no registry connection.
 * The returned ref holds the overrides while `host` is set. `onOverridden`, which must be stable, is told the names
 * each change of them touched, once they are in force. `onStyled`, stable too, hears each write or removal of the
 * globals stylesheet, which lives in the document's head rather than under the host: a setup may call `style` again
 * long after it applied the globals.
 */
export function useHostConditions(
  host: HTMLElement | null,
  opts: {
    hostId: string;
    globals: StoryGlobals;
    overrides: CssOverrides;
    setup: FrameSetup;
    isolate?: boolean;
    onOverridden?: (names: readonly string[]) => void;
    onStyled?: () => void;
  },
): RefObject<Overrides | null> {
  const { hostId, globals, overrides: persisted, setup, isolate = false, onOverridden, onStyled } = opts;
  const target = isolate ? (host?.ownerDocument.documentElement ?? null) : host;
  const scope = isolate ? ':root' : scopeOf(hostId);
  const { cssVarsScope } = setup;
  const overridesRef = useRef<Overrides | null>(null);
  const applied = useRef<CssOverrides>({});

  useLayoutEffect(() => {
    if (!target) return;
    applied.current = {};
    const selector = !cssVarsScope ? scope : isolate ? cssVarsScope
      : `${scope}:is(${cssVarsScope}), :root:is(${cssVarsScope}) ${scope}, ${scope} :is(${cssVarsScope})`;
    overridesRef.current = createOverrides(target.ownerDocument, selector);
    return () => {
      overridesRef.current?.dispose();
      overridesRef.current = null;
    };
  }, [target, scope, isolate, cssVarsScope]);

  useLayoutEffect(() => {
    const overrides = overridesRef.current;
    if (!overrides) return;
    const changed = changedOverrides(applied.current, persisted);
    for (const [name, value] of changed) overrides.set(name, value);
    applied.current = persisted;
    if (changed.length > 0) onOverridden?.(changed.map(([name]) => name));
  }, [target, scope, isolate, cssVarsScope, persisted, onOverridden]);

  useLayoutEffect(
    () => (target ? applyScopedGlobals(target, scope, globals, setup, onStyled) : undefined),
    [target, scope, globals, setup, onStyled],
  );

  return overridesRef;
}
