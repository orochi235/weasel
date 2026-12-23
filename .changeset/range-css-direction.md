---
"@weasel-js/ui": patch
---

An `InlineRange` runs its fill and marks from the side its thumb starts on when CSS `direction` sets it. That is right-to-left with no `dir` attribute, or `ltr` inside `dir="rtl"`.

<!-- entry: fix visual -->
