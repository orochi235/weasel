---
'@weasel-js/core': patch
---

Undoing a value op such as `setPose` restores what the node held when it applied, not a stale `from`.

The value read through `getNode` (or `getSelection`) when the op applies supersedes the stated `from`.

<!-- entry: fix -->
