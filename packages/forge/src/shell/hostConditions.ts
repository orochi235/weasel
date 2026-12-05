import { type RefObject, useLayoutEffect, useRef } from 'react';
import { createOverrides, type Overrides } from '../frame/cssVars';
import type { FrameSetup } from '../frame/FrameController';
import { createGlobalsTarget } from '../frame/globalsTarget';
import type { StoryGlobals } from '../protocol/messages';
import type { CssOverrides } from './cssVars/overrides';

/** `text` escaped for a CSS string token: a quote, a backslash, and a line break, which would end or bend it. */
const inCssString = (text: string) =>
  text.replace(/[\\"\n\r\f]/g, (c) => (c === '\\' || c === '"' ? `\\${c}` : `\\${c.charCodeAt(0).toString(16)} `));

/** A selector matching only the element carrying `id`, whatever characters it holds. */
export const scopeOf = (id: string) => `[data-fg-host="${inCssString(id)}"]`;

/** Applies `globals` to the host carrying `hostId` through `setup`; the returned function removes what it styled. */
export function applyGlobalsTo(host: HTMLElement, hostId: string, globals: StoryGlobals, setup: FrameSetup): () => void {
  const target = createGlobalsTarget(host, scopeOf(hostId));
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
 * The returned ref holds the overrides while `host` is set.
 */
export function useHostConditions(
  host: HTMLElement | null,
  opts: { hostId: string; globals: StoryGlobals; overrides: CssOverrides; setup: FrameSetup },
): RefObject<Overrides | null> {
  const { hostId, globals, overrides: persisted, setup } = opts;
  const { cssVarsScope } = setup;
  const overridesRef = useRef<Overrides | null>(null);
  const applied = useRef<Record<string, string>>({});

  useLayoutEffect(() => {
    if (!host) return;
    const scope = scopeOf(hostId);
    applied.current = {};
    overridesRef.current = createOverrides(
      host.ownerDocument,
      cssVarsScope ? `${scope}, ${scope} :is(${cssVarsScope})` : scope,
    );
    return () => {
      overridesRef.current?.dispose();
      overridesRef.current = null;
    };
  }, [host, hostId, cssVarsScope]);

  useLayoutEffect(() => {
    const overrides = overridesRef.current;
    if (!overrides) return;
    for (const name of Object.keys(applied.current)) if (!Object.hasOwn(persisted, name)) overrides.set(name, null);
    for (const [name, value] of Object.entries(persisted)) overrides.set(name, value);
    applied.current = { ...persisted };
  }, [host, hostId, cssVarsScope, persisted]);

  useLayoutEffect(
    () => (host ? applyGlobalsTo(host, hostId, globals, setup) : undefined),
    [host, hostId, globals, setup],
  );

  return overridesRef;
}
