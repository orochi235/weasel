---
"@weasel-js/audio": patch
---

An `AudioGraph` keeps every source following start and stop when a source's own hooks start, stop or edit the graph, or report `ended` late.

A source removed or stopped inside its start hook is stopped and disposed once the hook returns, a start or stop from inside a hook ends the pass it interrupted, and an `ended` from an earlier start or a source fading out no longer clears or re-stops the running one.

<!-- entry: fix -->
