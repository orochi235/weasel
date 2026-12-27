---
"@weasel-js/font": patch
"@weasel-js/renderer": patch
---

A glyph drawn far past its advance is no longer cut off or left out after it bakes.

A dynamic face's glyph record has its width and height as soon as it is measured; `page` is -1 until it is on an atlas page.

<!-- entry: fix visual -->
