---
'@weasel-js/forge': patch
---

A workshop built with a relative base loads the images a Vite plugin adds to its page in single quotes, unquoted, or through `srcset` or `poster`, rather than pointing them outside the build.

<!-- entry: fix -->
