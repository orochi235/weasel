---
"@weasel-js/renderer": patch
---

Writing an image or a patch into an opaque WebGL target's color texture lands its RGB and leaves the target opaque.

The alpha of what is written is dropped, so the target's alpha still blends and samples as 1.

<!-- entry: fix visual -->
