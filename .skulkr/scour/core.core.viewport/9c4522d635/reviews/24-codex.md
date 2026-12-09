# core.core.viewport review

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`.

## Pass 1

Reviewed the current 23-file area covering camera transforms, fit and clamping, wheel input, inertia, parallax, overlay geometry, and animation. One finding from static inspection.

### Medium — Overlay coordinates can include a derived container's frame when the renderer skips it

`packages/core/src/core/viewport/useNodeOverlayFrame.ts:130` supplies `composeWorldPose` with a pose and a parent reader but omits the scene's frame predicate. Without that predicate the fold treats every ancestor as a coordinate frame. In the scene's effective-pose fold, a container whose pose derives from its children is skipped as a frame. A child's overlay can consequently be offset by the derived container's bounds even when the child is drawn at the correct position. Overlay projection and its inverse then both use the wrong frame.
