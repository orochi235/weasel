import type { GlobalsTarget, StoryContext } from '@weasel-js/forge';
import { systemColorScheme, useSystemColorScheme, watchColorScheme, type ColorScheme } from '@weasel-js/react';

type Globals = StoryContext['globals'];
export type Mode = ColorScheme;

/** An explicit `light` or `dark` stands; anything else, `auto` included, follows the OS. */
export const resolveMode = (picked: unknown, system: Mode): Mode =>
  picked === 'light' || picked === 'dark' ? picked : system;

interface Followed {
  globals: Globals;
  target: GlobalsTarget;
  /** What the last `apply` returned, run when the root is forgotten. */
  undo?: (() => void) | undefined;
}

/**
 * An `applyGlobals` that hands `apply` the resolved mode, and applies each target's last globals again when the OS
 * scheme changes. One target per root: the workshop applies to every open story's host through this one function.
 * A root is forgotten, running what `apply` last returned to undo it, when forge disposes its target, or once it has
 * left the document, at the next apply or scheme change. The OS is watched only while a root is followed.
 * `dispose` stops following the OS for good, for a frame config that is about to be replaced: each root keeps what it
 * has until the next config applies, and is still undone when forge disposes its target.
 */
export function followScheme(
  apply: (globals: Globals, target: GlobalsTarget, mode: Mode) => void | (() => void),
): ((globals: Globals, target: GlobalsTarget) => void) & { dispose(): void } {
  const last = new Map<HTMLElement, Followed>();
  const watched = new WeakSet<GlobalsTarget>();
  let unwatch: (() => void) | null = null;
  let disposed = false;
  const stopWatching = () => {
    unwatch?.();
    unwatch = null;
  };
  const dispose = () => {
    disposed = true;
    stopWatching();
  };
  const run = (entry: Followed) => {
    entry.undo = apply(entry.globals, entry.target, resolveMode(entry.globals.mode, systemColorScheme())) ?? undefined;
  };
  const forget = (target: GlobalsTarget) => {
    const entry = last.get(target.root);
    if (entry?.target !== target) return;
    last.delete(target.root);
    if (last.size === 0) stopWatching();
    entry.undo?.();
  };
  const forgetDetached = (except?: HTMLElement) => {
    for (const [root, { target }] of last) if (root !== except && !root.isConnected) forget(target);
  };
  const rerun = () => {
    forgetDetached();
    for (const entry of last.values()) run(entry);
  };
  const applyGlobals = (globals: Globals, target: GlobalsTarget) => {
    forgetDetached(target.root);
    const entry: Followed = { globals, target };
    last.set(target.root, entry);
    if (!watched.has(target)) {
      watched.add(target);
      target.onDispose(() => forget(target));
    }
    if (!disposed) unwatch ??= watchColorScheme(rerun);
    run(entry);
  };
  return Object.assign(applyGlobals, { dispose });
}

/** The mode `picked` resolves to, following the OS while it does. */
export function useResolvedMode(picked: unknown): Mode {
  return resolveMode(picked, useSystemColorScheme());
}
