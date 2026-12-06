---
'@weasel-js/ui': patch
---

A property row's help puts its hidden description in the document or shadow root the row is in, and listens for Escape there, so a row mounted in a shadow root or portaled into an iframe keeps its description and closes its help on Escape.

<!-- entry: fix -->
