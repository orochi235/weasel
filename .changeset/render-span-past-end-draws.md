---
'@weasel-js/renderer': patch
---

A `render` span reaching past the frame's last command no longer stops the frame; it is cut to fit, with a warning.

<!-- entry: fix -->
