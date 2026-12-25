---
"@weasel-js/core": patch
---

`registry.trigger('tool.activate')` with no tool id, or with no active-tool dep, returns `false` instead of reporting success.

<!-- entry: fix -->
