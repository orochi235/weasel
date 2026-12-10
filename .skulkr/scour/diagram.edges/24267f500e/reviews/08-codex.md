# diagram.part2_1 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of edge resolution and hit areas, font measurement, container fitting, and force layout.

## A body locked during font loading can keep its fallback metrics after unlock

`packages/diagram/src/faceRemeasure.ts:66` records the face generation as handled before measuring. The measurement pass intentionally skips locked content, and the installer only schedules another pass on a face-generation change. Unlocking after the real face has arrived therefore leaves the old fallback dimensions in place until another text or font change. Track the skipped content so its geometry can be refreshed when it becomes editable.
