import { createRasterSession, rasterToPng, warmRender, type RasterImage, type RasterSession } from '@weasel-js/core';
import { checkResultBytes, PAGE_GLOBAL, type PageApi, type PageRequest, type PageResult } from './protocol';
import { pageRenderArgs, type PageSceneOptions } from './pageLoad';

export type { PageSceneOptions } from './pageLoad';

/** How a headless page reads and draws the scenes the host sends. Everything here is code, so it
 *  is the page script's to give: a request crosses as JSON. */
export interface HeadlessPageOptions {
  /** What each request's scene is read back with: the host's scenes' `registry`, which their node
   *  functions resolve against, and their `composition`, `layoutFrame` and `quantize`. A snapshot
   *  carries none of these, so match the scenes the host renders. Default: none, which reads only
   *  a scene of the kit's own functions under the rigid composition. */
  scene?: PageSceneOptions;
}

function toBase64(bytes: Uint8Array, what: string): string {
  checkResultBytes(bytes.length, what);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** Whether this page can get a WebGL2 context now. The probe's own context is released at once,
 *  rather than held against Chromium's per-page limit until it is collected. */
function probeContext(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2') as WebGL2RenderingContext | null;
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return gl !== null;
}

/**
 * Serve the host's renders from this page: the call a page script makes once, after registering its
 * fonts, paint kinds and node shapes. The default page script calls it with no options.
 */
export function serveHeadlessPage(options: HeadlessPageOptions = {}): void {
  const root = globalThis as Record<string, unknown>;
  if (Object.hasOwn(root, PAGE_GLOBAL)) throw new Error('serveHeadlessPage: this page already serves renders');
  const sceneOptions = options.scene ?? {};
  // The page's own canvas, so a lost context is seen and the session replaced: a lost one never comes back.
  let canvas: HTMLCanvasElement | null = null;
  const openSession = (): RasterSession => {
    canvas = null;
    return createRasterSession({
      createCanvas: (width, height) => Object.assign(canvas = document.createElement('canvas'), { width, height }),
    });
  };
  const lost = (): boolean => (canvas?.getContext('webgl2') as WebGL2RenderingContext | null)?.isContextLost() === true;
  let session = openSession();
  /** A probe found no context for the session opened in place of a lost one. */
  let refused = false;
  /** Replace the session if its context is lost, saying whether it was. */
  const replaceIfLost = (): boolean => {
    if (!lost()) return false;
    session.dispose();
    session = openSession();
    refused = !probeContext();
    return true;
  };
  // Chromium can refuse a page WebGL, at first or after its contexts are lost; only another page, or browser, renders again.
  const usable = (): boolean => !(refused || (canvas !== null && canvas.getContext('webgl2') === null));

  /** Draw on the session, and once more on the one opened in its place when its context is lost during the draw. */
  function draw(args: ReturnType<typeof pageRenderArgs>['args']): RasterImage {
    try {
      return session.render(args);
    } catch (err) {
      if (!replaceIfLost() || !usable()) throw err;
    }
    try {
      return session.render(args);
    } catch (err) {
      replaceIfLost();
      throw err;
    }
  }

  async function render(sent: PageRequest): Promise<PageResult> {
    const { args, format } = pageRenderArgs(sent, sceneOptions);
    await warmRender({ render: args });
    replaceIfLost();
    const image = draw(args);
    // The session drew, so it has a context, whatever a probe found when it opened.
    refused = false;
    if (format === 'png') {
      const blob = await rasterToPng(image);
      return { width: image.width, height: image.height, base64: toBase64(new Uint8Array(await blob.arrayBuffer()), `a ${image.width} × ${image.height} PNG`) };
    }
    const bytes = new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength);
    return { width: image.width, height: image.height, base64: toBase64(bytes, `a ${image.width} × ${image.height} RGBA render`) };
  }

  const api: PageApi = { render, usable };
  root[PAGE_GLOBAL] = api;
}
