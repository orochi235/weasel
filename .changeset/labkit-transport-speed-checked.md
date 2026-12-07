---
'@weasel-js/labkit': patch
---

`TransportControl.setSpeed` throws a `RangeError` for a speed that is not finite and positive, and the transport keeps the speed it had.

<!-- entry: fix -->
