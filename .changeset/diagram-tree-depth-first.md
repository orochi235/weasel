---
"@weasel-js/diagram": patch
---

The `tree` layout reads a graph that is not a tree as a true depth-first walk finds it: a node reached through an earlier sibling sits under that sibling, a rank lower, instead of being claimed by the shared parent first.

<!-- entry: fix visual -->
