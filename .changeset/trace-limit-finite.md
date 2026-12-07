---
'@weasel-js/routing': patch
---

`createTraceRing` and `createDispatchTrace` throw a `RangeError` for a limit that is not a finite number of zero or more, where `NaN` or `Infinity` let the trace grow without end.

<!-- entry: fix -->
