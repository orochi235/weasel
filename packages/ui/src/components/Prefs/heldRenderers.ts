import type { LeafRenderer } from './renderContext';

const everywhere = (): boolean => true;

/**
 * `renderers` for a form inside a `Disabled` scope: each is told its leaf is disabled. Only a renderer is told, since a
 * built-in control reads the scope itself, and told by its leaf it would give the reason of an `enableIf` that holds.
 */
export function heldRenderers(renderers: Record<string, LeafRenderer> | undefined): Record<string, LeafRenderer> | undefined {
  return renderers && Object.fromEntries(Object.entries(renderers).filter(([, renderer]) => renderer !== undefined).map(([key, renderer]) => [
    key, Object.assign<LeafRenderer, Pick<LeafRenderer, 'group' | 'wide'>>((ctx) => renderer({ ...ctx, disabled: true, disabledAt: everywhere }), { ...renderer }),
  ]));
}
