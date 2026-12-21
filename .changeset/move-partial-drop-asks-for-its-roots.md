---
'@weasel-js/editing': patch
---

A move that sends only part of the selection into a container asks that container's `canDropInto` about those nodes alone, not the whole selection

<!-- entry: fix -->
