---
"@weasel-js/ui": patch
---

A keyframe layer's Bézier handle keeps the offset it was grabbed at and moves only along the axes the pointer travels. It stays on its segment's key when keys are inserted ahead of it mid-drag.

<!-- entry: fix -->
