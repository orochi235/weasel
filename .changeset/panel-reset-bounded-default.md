---
'@weasel-js/ui': patch
'@weasel-js/ui-canvas': patch
---

A property panel stops offering a reset once a number already sits at its default as its record's bounds hold it, such as a default of 100 under a `maxAt` of 40.

`recordAfter`, exported beside `boundAt`, reads a record as it will stand once a value is written at a path.

<!-- entry: fix api -->
