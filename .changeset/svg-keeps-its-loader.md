---
"@weasel-js/renderer": patch
---

An SVG already loaded goes on re-rasterizing through the loader it was loaded with after `setImageLoader` installs another.

<!-- entry: fix -->
