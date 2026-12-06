---
'@weasel-js/forge': patch
---

A CSF story that replaces its meta's `parameters.forge` with `null` (or sets `isolate: null`) is no longer isolated by the story index, matching how the loader merges parameters.

<!-- entry: fix -->
