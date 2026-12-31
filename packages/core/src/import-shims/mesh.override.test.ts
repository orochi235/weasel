/**
 * An app that overrides the `mesh-gradient` kind and only afterward imports `@weasel-js/core/mesh` (a mesh editor
 * loaded on demand, say) keeps its override live: the import's built-in registration is a fallback, which goes
 * beneath it. A fresh module graph, so the mesh module has not been imported before the override.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Paint } from '@weasel-js/paint';

describe('importing @weasel-js/core/mesh after an override of its kind', () => {
  it('leaves the override live in both registries, and each disposer removes only its own entry', async () => {
    vi.resetModules();
    const kinds = await import('@weasel-js/paint-kinds');
    const draw = await import('@weasel-js/renderer');
    const custom = {
      id: 'mesh-gradient',
      label: 'Custom mesh',
      seed: (color: string) => ({ kind: 'mesh-gradient', color } as unknown as Paint),
      colorOf: () => undefined,
    };
    const off = kinds.registerPaintKind(custom);
    const mesh = await import('./mesh');
    expect(kinds.getPaintKind('mesh-gradient')).toBe(custom);
    expect(draw.getPaintDrawKind('mesh-gradient')).toBe(custom);
    off();
    const builtIn = kinds.getPaintKind('mesh-gradient');
    expect(builtIn).toBeDefined();
    expect(builtIn).not.toBe(custom);
    expect(builtIn?.id).toBe(mesh.MESH_GRADIENT_KIND);
    expect(draw.getPaintDrawKind('mesh-gradient')).toBe(builtIn);
    // Loading a fresh module graph is most of the test: 4 to 5 s on an idle machine.
  }, 30_000);
});
