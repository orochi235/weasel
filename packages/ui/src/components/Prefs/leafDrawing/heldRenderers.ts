import { isHeldLeaf } from './readout';
import type { LeafContext, LeafRenderer } from '../form/renderContext';

const everywhere = (): boolean => true;

/** `renderers`, each told its leaf is disabled where `isHeld` says so. */
function telling(renderers: Record<string, LeafRenderer>, isHeld: (ctx: LeafContext) => boolean, readOnly: boolean): Record<string, LeafRenderer> {
  return Object.fromEntries(Object.entries(renderers).filter(([, renderer]) => renderer !== undefined).map(([key, renderer]) => [
    key, Object.assign<LeafRenderer, Pick<LeafRenderer, 'group' | 'wide'>>((ctx) => renderer(isHeld(ctx) ? { ...ctx, disabled: true, disabledAt: everywhere, ...(readOnly ? { readOnly } : {}) } : ctx), { ...renderer }),
  ]));
}

/**
 * `renderers` for a form that may hold rows: each is told its leaf is disabled, every one in a form inside a `Disabled` scope
 * (`isFormHeld`), and in one bound to a scope (`isScoped`) those of a leaf the scope holds. Only a renderer is told, since a
 * built-in control reads the `Disabled` scope itself, and told by its leaf it would give the reason of an `enableIf` that
 * holds; and draws a leaf the form's scope holds as a readout.
 */
export function heldRenderers(renderers: Record<string, LeafRenderer> | undefined, isFormHeld: boolean, isScoped: boolean, readOnly = false): Record<string, LeafRenderer> | undefined {
  if (!renderers || (!isFormHeld && !isScoped)) return renderers;
  return telling(renderers, isFormHeld ? everywhere : ({ pref }) => isHeldLeaf(pref), readOnly);
}
