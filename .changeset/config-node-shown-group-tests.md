---
'@weasel-js/labkit': minor
'@weasel-js/forge': patch
---

`isConfigNodeShown` takes the node's dotted path as an optional fifth argument and reads a test written from the node's group (`from: 'group'`) against it, as the panel does, so Forge no longer reports such a row hidden while the panel draws it.

<!-- entry: fix api -->
