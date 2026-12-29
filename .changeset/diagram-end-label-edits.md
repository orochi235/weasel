---
"@weasel-js/diagram": minor
"@weasel-js/diagram-formats": patch
---

DiagramView reports which end label moved so the host can save the placement on that end.

Store the placement in `DataEdge.endLabelPlacements[end]` for an end label and remove that override when reset reports `null`.

<!-- entry: rank=10 fix api -->
