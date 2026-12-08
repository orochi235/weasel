---
'@weasel-js/labkit': patch
'@weasel-js/forge': patch
---

`f.object` throws on a field key holding a `.`, which its control would read as a nested path, and forge leaves such a story arg out of its controls.

<!-- entry: fix -->
