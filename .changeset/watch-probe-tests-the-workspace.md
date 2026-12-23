---
'@weasel-js/forge': patch
---

A dev server's watch probe writes on the filesystem its sources are on, so a workspace on a mount that delivers no file events gets the warning.

`fileEventsArrive` takes an `in` option naming the directory to probe from; it defaults to the OS temp directory.

<!-- entry: fix api -->
