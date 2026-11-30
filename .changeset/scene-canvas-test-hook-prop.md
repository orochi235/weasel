---
'@weasel-js/core': minor
---

`<SceneCanvas testHook={false}>` never answers `window.__weaselTest`, so a chrome canvas leaves the hook to the document's canvas.

Default `true`. The prop sits on `SceneCanvasDevProps`, beside the dev HUDs and `debug`, which `SceneCanvasProps` now extends.

<!-- entry: api -->
