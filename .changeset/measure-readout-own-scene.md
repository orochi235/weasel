---
'@weasel-js/measure': patch
---

A measurement readout's commands are disabled, saying why, while the canvas last used shows another scene

This applies to several measured canvases under one `<ActionsProvider>`. To keep each readout live, give each canvas a yoke and put its readout inside `<Yoke value={yoke}>`, or give each canvas its own providers.

<!-- entry: fix -->
