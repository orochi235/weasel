# kernel3d_5 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered 3D snap sessions and sources, camera gesture actions, tool sets, and world geometry.

## A held axis move can report stale snap feedback after a projection miss

Low severity. Confirmed by source inspection in `packages/kernel3d/src/snap/session3d.ts` at `unsnapped` in `createSession3d`. When an axis move temporarily cannot project, the session clears the live readout and returns the whole previous outcome to keep its last position. That outcome can still say the snap is held and contain the previous marks. An outcome consumer can continue showing a snap that the live readout already cleared. Preserve the previous landing while returning fresh feedback fields that agree with the store.
