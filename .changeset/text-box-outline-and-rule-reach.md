---
"@weasel-js/renderer": minor
"@weasel-js/text": minor
---

Text with a long swash, or an underline its font sets far from the baseline, is no longer cropped or culled while part of it shows

A text's bounds now take in each glyph's outline and each decoration rule's own metrics. `@weasel-js/text` exports what they are read with, `outlineReach` and `ruleReaches`.

<!-- entry: fix visual api -->
