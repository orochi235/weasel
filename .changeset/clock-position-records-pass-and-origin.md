---
'@weasel-js/clock': minor
---

`holdPosition` keeps the pass and shown time a recorded position stood at, whatever the clock it holds declares, as `clockPosition` now records the pass and origin it stood at.

`ClockPosition` gains `pass` and `shownOrigin`, written by `clockPosition` on every record beside `measured`. A record made before them is read as before.

<!-- entry: fix api data -->
