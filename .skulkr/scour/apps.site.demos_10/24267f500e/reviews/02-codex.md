# apps.site.demos.part4_4 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: resize snapping, rig animation and tools, rotated resize, and routing demo styles.

## Findings

1. **A rejected press can overwrite the rotated-resize demo's active drag.** The demo updates its drag reference and preview after calling the drag hook, regardless of whether the hook accepted the press (`apps/site/demos/RotatedResizeMathDemo.tsx:173`). The hook rejects non-primary presses and second presses during a live session (`packages/routing/src/interactions/handleDrag/handleDrag.ts:196`). A second press over a valid target can therefore replace the first gesture's anchor and starting poses while the first pointer still owns the session. Its next movement can jump or switch what the gesture does.
