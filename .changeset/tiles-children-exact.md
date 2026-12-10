---
'@weasel-js/tiles': patch
---

The plane scheme's `childrenOf` throws a `RangeError` for a tile whose children's indices are not exact integers, rather than answering duplicate keys with bounds of no width.

<!-- entry: fix -->
