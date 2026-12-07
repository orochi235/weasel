---
'@weasel-js/ui': patch
---

Focus scopes and roving toolbars pass over a control inside a shadow root whose host is hidden, in browsers without `checkVisibility`.

<!-- entry: fix -->
