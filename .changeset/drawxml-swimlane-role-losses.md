---
'@weasel-js/diagram-formats': patch
---

Reading draw-style XML warns where a swimlane sets a header, fill, or outline its region draws otherwise.

A lane read from draw-style XML no longer keeps a fill or outline width of its own, since a lane draws neither.

<!-- entry: fix data -->
