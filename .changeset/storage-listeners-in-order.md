---
'@weasel-js/storage': major
---

A record cache's listeners hear changes in the order they were made, so one that writes a record during a notice no longer leaves the listeners after it on the older value.

<!-- entry: fix -->
