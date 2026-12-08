---
'@weasel-js/renderer': patch
---

A `render` span that reaches past the frame's last command no longer stops the frame drawing: it is cut to the commands there are, with a development warning.

<!-- entry: fix -->
