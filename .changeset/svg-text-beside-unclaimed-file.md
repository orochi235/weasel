---
'@weasel-js/core': minor
'@weasel-js/editing': patch
---

SVG markup that arrives beside a file no content handler takes, such as a PDF, is placed, as the drag's ghost showed.

A content handler can read `IngestCtx.claimed`, the items some handler took in this arrival, to tell whether a file beside its string will land.

<!-- entry: fix api -->
