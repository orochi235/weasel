---
'@weasel-js/ui': patch
---

An `InlineRange` drag released where it began ends in `onValueCancel`, so a caller that opened something on `onValueInput` closes it.

<!-- entry: fix -->
