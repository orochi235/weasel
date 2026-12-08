# kernel3d_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered aim conversion, axis movement and hit handles, camera basis and controls, and camera gesture wiring.

## Constructing an aim can discard the viewport's existing up direction

Medium severity. Confirmed by source inspection in `packages/kernel3d/src/aim.ts` at `aimOf3d` and `aimSpace3d`. Both constructors overwrite the supplied viewport's up vector with the default unless the caller separately passes the same value as an option. A viewport already configured for a different up axis can therefore draw a different camera orientation from the frustum shown in an aim overlay. Panning the aim can also use the wrong ground plane. Resolve the up direction from the explicit option, then the viewport, then the default.
