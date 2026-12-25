---
'@weasel-js/react': patch
---

An update-phase `useVisibleRaf` loop asked for partway through an animation frame runs in the next frame, ahead of its paints, so two paint loops of one frame paint the same state.

<!-- entry: fix -->
