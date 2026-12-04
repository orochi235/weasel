---
'@weasel-js/ui': patch
---

`DetailRow` shows its placeholder for a value that renders nothing, such as `{cond && value}` while `cond` is false, `''`, or an empty mapped list, not only for `null` or `undefined`.

<!-- entry: rank=0 fix -->
