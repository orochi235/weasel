---
"@weasel-js/core": minor
"@weasel-js/diagram": patch
---

Adding, resizing, and releasing lanes checks the poses the layout would write and honors its refusal before editing.

A pool needs a layout to offer or accept an added lane. Releasing or resizing a lane in a pool without a layout leaves the other lanes in place.

<!-- entry: fix api visual -->
