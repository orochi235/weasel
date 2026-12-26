---
'@weasel-js/audio': major
---

A scheduled callback or `onLate` that returns a rejected promise is reported with `console.error`, as one that throws is, instead of surfacing as an unhandled rejection.

<!-- entry: fix -->
