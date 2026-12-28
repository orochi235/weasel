## An axis drag on a derived selection is measured at a different depth from its handle
- where: packages/kernel3d/src/axisMove/action.ts:121 (createAxisMove)
- scenario: Select a mark whose derivePose places it several units closer to the camera than the node it depends on. The arrow is centered on the selected mark's shown box. Starting the drag delegates to beginMove, which replaces the mark with its dependency via moveSources before supplying ids to snap. The line session centers its cast on the dependency's box, so even a side-on drag moves the mark's arrow by the wrong number of pixels.
- evidence: read
- severity: medium
- fix: packages/kernel3d/src/snap/session3d.ts
- size: design
- cause: the drawn handle and the drag cast use different subject ids
- confidence: sure

## A press beyond the end of a shaft can beat a handle painted there
- where: packages/kernel3d/src/axisMove/handles.ts:127 (paintedAt)
- scenario: Set headPx to 0 for a shaft-only gizmo. Where the end of a later arrow lies just before a point on another arrow, pointSegmentDistance reports the later arrow as painted up to one pixel beyond its endpoint. The layer uses the renderer's default butt cap, so those pixels belong only to the other arrow, which should win even with hit slop enabled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: distance to a segment tests round caps while the layer paints butt caps
- confidence: sure

## A 3D aim target projects landmarks beyond its far clip plane
- where: packages/kernel3d/src/aim.ts:146 (aimSpace3d.project)
- scenario: Give the overview camera distance 10 and far 30 and face it in the same direction as a detail camera with far 100. The detail's far rectangle is entirely beyond the overview's far plane, yet outlineIn returns a polygon in the overview because projectPoint accepts all four vertices. AimSpace.project promises null for a point that does not draw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aim projection applies the near clip only
- confidence: sure

## An infinite dolly-out factor stalls instead of reaching the configured limit
- where: packages/kernel3d/src/camera.ts:266 (dollyBy)
- scenario: An application uses the documented infinite factor to send a camera at distance 10 to its zoom-out limit, with the default maxDistance of 500. The product is Infinity and heldFinite returns the original camera before the distance clamp runs. The explicit camera ruling in docs/unruled.md says an infinite factor reaches the distance limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the finite check rejects the documented limit input before clamping
- confidence: sure

## Dolly params accept both a wheel delta and a pinch scale, silently dropping the delta
- where: packages/kernel3d/src/actionParamSchema.ts:8 (DollyParams)
- scenario: A caller uses a shared camera control to trigger camera.dolly with a wheel delta of 120 and an idle pinch scale of 1. The bag typechecks. The action chooses scale, computes a factor of 1, and passes without applying the wheel movement. The params describe two alternative inputs but allow both in the same trigger.
- evidence: read
- severity: low
- fix: packages/kernel3d/src/tools.ts
- size: design
- cause: one optional-field bag represents two mutually exclusive inputs
- confidence: sure

## Files read

packages/kernel3d/src/actionParamSchema.ts
packages/kernel3d/src/aim.ts
packages/kernel3d/src/axisMove/action.ts
packages/kernel3d/src/axisMove/handles.ts
packages/kernel3d/src/axisMove/layer.ts
packages/kernel3d/src/camera.ts
packages/kernel3d/src/cameraBindings.ts
packages/kernel3d/src/cameraDep.ts
packages/kernel3d/src/cameraRig.ts

<!-- done: 5 findings, files read: 9 -->
