---
'@weasel-js/forge': patch
---

forge reads a top-level binding as reassigned when a default parameter, a computed method name, or a switch's discriminant assigns it, even where the function, method, or case declares a local of the same name.

<!-- entry: fix -->
