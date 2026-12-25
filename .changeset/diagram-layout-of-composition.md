---
"@weasel-js/diagram": minor
---

`diagramLayoutOf` takes `{ composition }`, the one `diagramScene` was built with, and reports world places under it; it read every build rigidly before, so a member of a container under another composition was reported somewhere it was not.

<!-- entry: fix api -->
