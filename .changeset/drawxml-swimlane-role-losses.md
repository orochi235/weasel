---
'@weasel-js/diagram-formats': patch
---

Reading draw-style XML warns where a swimlane sets what its region draws otherwise: a header of another depth or side, a header filled apart from its body, and a lane's own outline width or fill.

A lane read from draw-style XML no longer keeps a fill or outline width of its own, since a lane draws neither.

<!-- entry: fix data -->
