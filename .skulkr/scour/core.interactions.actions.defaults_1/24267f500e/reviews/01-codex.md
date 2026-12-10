# core.interactions.actions.defaults_1 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed cancellation, container scrolling, context menus, subtree copies, action exports, operand and lock gating, nudging, segment hits, and slicing. One finding from static inspection.

### Low — Wheel hit-testing can use a scrollable container's committed position during a preview

`packages/core/src/interactions/actions/defaults/containerScroll.ts` uses `sceneViewPoseAdapter` in `scrollablesAt` to compute each container's hit box and clip. That adapter accounts for scroll offsets but reads node poses through the document adapter. A pose override can move a container on screen without moving its wheel hit region. The wheel can fall through to viewport panning over the visible container, or scroll the container over its old location when the top-hit filter has no competing hit.
