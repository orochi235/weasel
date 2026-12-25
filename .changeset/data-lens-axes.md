---
'@weasel-js/core': minor
---

A `DataLens` can say how its field maps to numbers, so a clip can move a field that is not plain numbers

`axes?(like)` answers the field's `TargetAxes`, given the value it starts from, as `PoseDescriptor.axes` does. `sceneDataTarget` uses it when its own `axes` argument is absent, and `sceneClipTargets` binds such a field without throwing.

<!-- entry: fix api -->
