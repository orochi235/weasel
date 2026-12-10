---
'@weasel-js/renderer': patch
---

A group with effects whose buffer would pass the device's largest texture keeps every visible pixel, giving up only off-screen pixels its effects read, rather than cutting off content at the right or bottom edge.

<!-- entry: fix visual -->
