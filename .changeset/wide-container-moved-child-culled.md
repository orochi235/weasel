---
'@weasel-js/core': patch
---

A node moved into a container with many children is drawn and picked on the next frame, where it could be culled from that container's query until its next change.

<!-- entry: fix visual -->
