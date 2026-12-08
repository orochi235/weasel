# ui.components.Slider_1 — Codex single-pass review

Reviewed Weasel main commit `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`. Static review of slider CSS and readout positioning.

## Findings

### [Low] Straight-slider readouts can overlap after their content resizes

`packages/ui/src/components/Slider/ReadoutsBelow.tsx:43` observes only the containing row. Its labels are absolutely positioned and the row's height is explicitly set by the stacking algorithm. A web font load or a change inside a custom readout can resize one label without resizing the row or rerendering the slider. The labels then keep their old vertical positions and can overlap despite the collision avoidance.
