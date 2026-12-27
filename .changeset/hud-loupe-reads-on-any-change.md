---
"@weasel-js/hud": patch
---

A parked loupe reads its picture and color again whenever anything they depend on changes.

That includes the lens moving under Glass, a `<CanvasView>` panel panning under the aim, the pane moving on a shared canvas, and a new pixel density. A new lens reads the color under its first aim before any pointer comes.

<!-- entry: fix -->
