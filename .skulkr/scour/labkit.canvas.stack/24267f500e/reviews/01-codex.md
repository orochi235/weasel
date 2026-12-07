# labkit.canvas_1 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered camera input and contributions, canvas stacking, linked cursors, host actions, and orbit integration.

## Orbit captures double-click reset even without a home camera

Medium severity. Confirmed by source inspection in `packages/labkit/src/canvas/Orbit.tsx` at `OrbitDispatch` and `packages/kernel3d/src/tools.ts` at `cameraHomeAction`. The orbit host enables double-click home by default and its dependency always returns a home camera, substituting the current view when none was configured. The action treats that as a real reset, calls the host's change callback, and handles the gesture instead of passing it. A double-click binding can therefore be displaced by a reset that does nothing. Leave the binding inactive or have the dependency report no home when one is absent.
