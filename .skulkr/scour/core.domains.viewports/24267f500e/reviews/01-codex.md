# core.domains_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed path effect sources, pose runs, presentation navigation, entered-group chrome and scope, and viewport aims, layers, hit routing, and markers. One finding from static inspection.

### Medium — Stopping a pose run after a scene switch can commit the prior scene's previews

`packages/core/src/domains/poseRun/usePoseRun.ts:120` commits the last preview map to the scene in the latest options. The hold transfers to a new scene on the next animation tick. If the scene changes and the host calls `stop()` before that tick, the map still contains poses produced for the old scene. A node with the same ID in the new scene can receive the old pose as an undoable edit.
