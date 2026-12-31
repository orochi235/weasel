import type { ShaderProgramHandle, WeaselRenderer } from '@weasel-js/renderer';

/** Compile `shaders` on `renderer`, warning past one that fails, on either backend once its compile is known: the
 *  rest of the scene still paints. */
export function registerShaders(renderer: WeaselRenderer, shaders: readonly ShaderProgramHandle[] | undefined): void {
  if (!shaders) return;
  for (const handle of shaders) {
    renderer.registerProgramAsync(handle).catch((e: unknown) => {
      console.warn(`weasel: failed to register shader "${handle.id}":`, e);
    });
  }
}
