---
"@weasel-js/core": patch
---

Undo restores deleted nodes to their captured parent and before any following sibling already present.

Custom adapters that store parent links separately can read the fourth argument to `insertNode` for the destination.

<!-- entry: fix data api -->
