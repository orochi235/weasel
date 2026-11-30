---
'@weasel-js/labkit': minor
---

Every `<Lab>` mounts a lens over its body, which each trial's toolbar Loupe toggle opens; `loupe={false}` turns it off.

`loupe` takes a `LoupePreset` (`{ id, mount }`): `LOUPE_FULL` from `@weasel-js/labkit/loupe` is the default and loads lazily, `LOUPE_LITE` from `@weasel-js/labkit/loupe/lite` mounts one hover lens instead, and `false` mounts none. A lab that mounts its own `<LensOverlay>`, or passes `labLoupe` in `labChrome`, passes `loupe={false}`; a `labLoupe` beside a preset is dropped with a development warning.

While a loupe is mounted, every trial's toolbar carries Loupe and Eyedropper toggles and the picked color (ids `loupe`, `eyedropper` and `picked-color`, which `suppress` and `hide` take). The Loupe toggle opens a Glass lens that follows the pointer and closes it when turned off; the Eyedropper picks the color the lens's source shows under a click. Under a host-owned surface that offers no `top` buffer, the lab lends one of its own, a tile of the host's surface, for the lens to paint into.

<!-- entry: rank=20 new api behavior visual -->
