---
'@weasel-js/editor': patch
---

`useHoldContentUnderChrome` pans by the strip's height in its own pixels, so content stays still when a toolbar row comes or goes under a scaled ancestor.

<!-- entry: fix -->
