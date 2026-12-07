# labkit.canvas_2 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered stage sizing and transforms, camera registration and zoom, host measurements, coordinate mapping, and layer scheduling.

## Replacing one layer descriptor invalidates every canvas layer

Low severity. Confirmed by source inspection in `packages/labkit/src/canvas/useLayerScheduler.ts` at `useLayerScheduler`. The scheduler tracks each layer's render callback by ID and marks changed callbacks dirty. A second effect also marks every layer dirty whenever the containing array changes. Updating one layer through the normal immutable array replacement therefore repaints all visible layers even if their callbacks, visibility, camera, and backing dimensions are unchanged. Track per-layer changes separately from changes to the inputs shared by the whole stack.
