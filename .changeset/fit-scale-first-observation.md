---
'@weasel-js/ui': patch
---

A fit scope's scale stage fits a member again when its room changed between joining and the resize observer's first report, rather than keeping the scale it measured at joining until the next resize.

<!-- entry: fix -->
