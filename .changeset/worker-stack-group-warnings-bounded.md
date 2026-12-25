---
'@weasel-js/core': patch
---

A worker canvas stack forgets the layer groups it warned about once they are gone, so a group added again warns again and the record stays the size of the groups present

<!-- entry: rank=-5 fix -->
