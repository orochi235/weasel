---
'@weasel-js/diagram': minor
'@weasel-js/diagram-formats': minor
---

Reset label puts a dragged label back where it stood before the drag: an end label at its own end with its inset, an authored fraction or `dodge: false` as the author left it.

A drag records that placement on the label as `DiagramLabel.draggedFrom`, and a second drag keeps the first's. `onMoveLabel` reports a drag's placement with it, so store it whole in `labelPlacement`; for Reset label it reports the recorded placement, or `null` where that was `LABEL_PLACEMENT`. A label saved before this field has no recorded drag, and its placement counts as the author's. Diagram JSON and a scene read back keep the field; draw-style XML warns that it is left out.

<!-- entry: fix api data -->
