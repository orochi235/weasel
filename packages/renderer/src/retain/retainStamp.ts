import { glyphGeneration } from '@weasel-js/font';
import { defaultOpenFill } from '@weasel-js/geom';
import { markerGeneration } from '@weasel-js/stroke';
import { textEngineGeneration } from '@weasel-js/text';
import { compositeProgramId } from '../effects/composite';
import { bitmapNameGeneration } from '../images/bitmapNames';
import { paintDrawKindRegistry, paintLoaderGeneration } from '../paintKinds';
import { programSourceRegistry } from '../shaders/registerProgram';
import { imageLoadGeneration } from '../textures/imageLoadGeneration';
import { retryFailedTextures, textureRegistry } from '../textures/registerTexture';

/** What every retained surface depends on beyond its key, as `RetainedSurfaces.beginFrame` takes it: the registries
 *  any command can read from, then what the renderer itself draws under (`own`). */
export function retainStampFor(own: readonly unknown[]): unknown[] {
  // Registered on first ask, which would otherwise come mid-frame and leave the surfaces that frame drew stale.
  compositeProgramId();
  // Before the registry's version is read, so a tile that lands now redraws what lacks it this frame.
  retryFailedTextures();
  return [glyphGeneration(), textEngineGeneration(), textureRegistry.getVersion(), imageLoadGeneration(),
    paintDrawKindRegistry.getVersion(), paintLoaderGeneration(), defaultOpenFill(),
    markerGeneration(), programSourceRegistry.getVersion(), bitmapNameGeneration(), ...own];
}
