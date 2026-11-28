---
'@weasel-js/diagram-formats': patch
---

Reading diagram JSON keeps only a document's own keys, so an unknown top-level field no longer rides along into the next write.

<!-- entry: fix data -->
