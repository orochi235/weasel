---
'@weasel-js/routing': patch
---

Activating another canvas under shared providers moves its deps and active tool before the shared actions registry notifies, so a subscriber reading them sees the newly active canvas.

<!-- entry: fix -->
