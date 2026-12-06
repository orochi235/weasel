---
'@weasel-js/ui': patch
---

`CommandPalette` and `useActionStates` ask `enabled` at a variant's `params.world`, as `trigger` does. Such a variant no longer shows disabled when it would run.

<!-- entry: fix -->
