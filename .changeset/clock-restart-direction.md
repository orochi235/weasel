---
'@weasel-js/clock': minor
'@weasel-js/labkit': minor
---

`ClockHandle.restart` takes a direction, `1` for forward or `-1` for backward, and starts from the end that has a run left that way.

Without one it goes the way the declared `rate` does. Play on a finished trial clock declared backward and switched to forward now starts it over forward.

<!-- entry: new api fix -->
