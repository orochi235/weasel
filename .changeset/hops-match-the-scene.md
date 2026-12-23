---
'@weasel-js/diagram': patch
---

Line jumps follow the document's setting after a paste, an undo, an untracked write, a data replacement, or a remount

Every edit clears the stored jumps of each connector while jumps are off, and while they are on it rewrites any that differ from the crossings drawn. A locked connector catches up in the edit that unlocks it.

<!-- entry: fix visual -->
