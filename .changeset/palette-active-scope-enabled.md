---
'@weasel-js/ui': patch
---

`CommandPalette` and `useActionStates` ask whether an action can run in the active canvas's scope, where it runs, so a command a child canvas's selection enables no longer shows disabled in a palette mounted above it.

<!-- entry: fix -->
