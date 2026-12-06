---
'@weasel-js/ui': patch
---

`CommandPalette`, `ActionBar`, and `useActionStates` ask an action's `enabled` at the world point a variant's `params.world` carries, as `trigger` does, so such a variant is no longer shown disabled when it would run.

<!-- entry: fix -->
