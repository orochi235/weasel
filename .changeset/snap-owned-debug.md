---
"@weasel-js/core": major
"@weasel-js/routing": major
---

The snap debug overlay restores a live trail’s candidates after a temporary placement ends

Custom debug sinks implement `snapWriter()`. Each writer accepts a complete frame with `write(candidates)` and releases its frame with `end()`.

<!-- entry: breaking fix visual -->
