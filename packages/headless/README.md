# @weasel-js/headless

Render a weasel scene to pixels from Node — on a server, in a build script, in a CLI. The host
runs core's `renderSceneToPixels` in a headless Chromium page, so the pixels come from the same
WebGL2 renderer a browser draws with. Node itself has no WebGL2 binding the renderer can rely on.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/headless).

## Install

```sh
npm install @weasel-js/headless
npx playwright-core install chromium
```

The second line downloads the Chromium the host launches, the revision its own `playwright-core`
expects. `playwright-core` comes with this package; the browser does not.

## Usage

```ts
import { writeFile } from 'node:fs/promises';
import { createNodeRasterHost } from '@weasel-js/headless';

const host = createNodeRasterHost();
try {
  const { png } = await host.renderPng({
    scene,                                   // a live Scene, or its toJSON() snapshot
    sourceRect: { x: 0, y: 0, width: 800, height: 600 },
    scale: { x: 2, y: 2 },
    background: '#ffffff',
  });
  await writeFile('page.png', png);
} finally {
  await host.dispose();
}
```

`render` returns the raw raster instead: `{ width, height, data }`, straight RGBA, top-down, the
bytes `renderSceneToPixels` returns. `renderPng` encodes in the page through a 2D canvas, which
stores premultiplied color, so a translucent pixel can move by a step; use `render` when the exact
bytes matter.

Nothing launches until the first render. Every render after it reuses the page, its WebGL2 context
and its compiled programs, so open one host for a batch and `dispose` it at the end (or hold it in
`await using`). `dispose` closes the browser the host launched. Pass `browser` to render in one you
launched yourself; the host then closes only its own page.

## What crosses into the page

The scene and the arguments go as JSON. What `renderSceneToPixels` takes as code stays
behind: `drawOne`, `resolveImage`, `alphaFor`, `colorOverrides` and `trimOverrides`. Nodes draw through the
painters registered in the page, which by default are core's built-ins. The scene crosses in
core's snapshot codec (`encodeSnapshot` from `@weasel-js/core/json`). A live scene, and a
`toJSON()` snapshot holding a typed array, are encoded as they are. Any other snapshot is read as
already encoded, as a saved file holds it, so plain numbers under a `coords` or `commands` key
arrive as a path's typed arrays. Pass the live scene, or `encodeSnapshot` the snapshot yourself,
when its data holds plain numbers under those keys.

The default page registers no fonts, so text draws nothing, and it reads each scene back with
no scene options: only the kit's own node functions, under the rigid composition. Whatever else a
scene is built with is code, so the page script gives it. Bundle a page script that registers your
fonts, paint kinds and node shapes, then calls `serveHeadlessPage` with what your scenes are read
back with, as one classic script, and pass its source as `pageScript`:

```ts
// page.ts, bundled as an IIFE
import { registerFont } from '@weasel-js/core';
import { serveHeadlessPage } from '@weasel-js/headless/page';
import { registry, composition, quantize } from './scene-config';

registerFont(/* … */);
serveHeadlessPage({ scene: { registry, composition, quantize } });
```

`scene` takes what `loadScene` does: the `registry` your nodes' `clipFromPose`, `derivePath`,
`derivePose`, `copiesFromPose` and `layout` keys resolve against, and the `composition`,
`layoutFrame` and `quantize` rule your scenes were made with. A snapshot carries none of them, so
they must match the scenes the host sends. A scene naming a registry key the page lacks is refused
with an error naming the key. A composition or rule the page lacks is not detectable from the
snapshot, and draws the scene as the page's own options place it.

The page draws through `renderSceneToPixels`, the 2D view's pipeline, so it renders what that does:
poses a composition folds into the 2D scene walk and the painters read. A 3D scene
(`@weasel-js/kernel3d`'s `Pose3`) does not render here.

## Pixels and the browser's

On one machine, the host's pixels equal the ones a page in Playwright's Chromium draws for the
same scene: one WebGL2 implementation, given the same commands, draws the same bytes. Across GPUs
and drivers they need not match, so don't compare a render against committed pixels.

## License

MIT
