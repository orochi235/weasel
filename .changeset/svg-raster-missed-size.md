---
'@weasel-js/renderer': patch
'@weasel-js/core': patch
---

An SVG size a custom image loader cannot make is asked for once, not again after each zoom out.

A worker's canvas waits for the size it asked the page for, past any other size the page was making.

<!-- entry: fix -->
