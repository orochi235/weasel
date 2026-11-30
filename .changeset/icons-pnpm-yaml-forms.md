---
'@weasel-js/icons-plugin': patch
---

A `pnpm-workspace.yaml` whose `packages` list sits at column 0, holds a comment, or is written inline as `[a, b]` is read whole, so a dev server finds every workspace package it names.

<!-- entry: fix -->
