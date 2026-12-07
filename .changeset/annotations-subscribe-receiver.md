---
'@weasel-js/labkit': patch
---

`useAnnotations` and `useAnnotationsOptional` call a provided `AnnotationsApi`'s `subscribe` on the API itself, so a class implementing it can use `this`.

<!-- entry: fix -->
