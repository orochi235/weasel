---
"@weasel-js/paint": patch
"@weasel-js/text": patch
---

`strokeKey` keys a stroke that draws only marker heads by its shape and heads rather than as no stroke, so text converted to paths keeps a run's heads apart from a run with no stroke.

<!-- entry: fix visual -->
