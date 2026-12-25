---
'@weasel-js/labkit': patch
---

A still marks itself `lk-lab--still-ready` only once the presented trial's body has committed and its clock, if it declares one, has registered and been held, counting its frames again when a clock registers late or the body goes away.

<!-- entry: fix -->
