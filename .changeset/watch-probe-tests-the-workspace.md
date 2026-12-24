---
'@weasel-js/forge': minor
---

A dev server's watch probe writes where its sources are, so a workspace on a mount that delivers no file events gets the warning.

`fileEventsArrive` takes an `in` option naming the directory to probe from; it defaults to the OS temp directory.

<!-- entry: fix api -->
