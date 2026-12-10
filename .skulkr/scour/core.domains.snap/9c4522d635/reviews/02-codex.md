# core.domains.snap review

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`.

## Pass 1

Reviewed snap sources, probe and constraint construction, angle and point resolution, scene and screen reads, session lifecycle, resize math, and readout rendering. One finding from static inspection.

### Medium — Rotation snapping can use another node's previous displayed angle

`packages/core/src/domains/snap/rotationSource.ts:16` keys its angle cache on the scene version, the rotation reader, and the excluded nodes. The reader in `sceneReads.ts` uses the view-side pose frame, so its answers reflect live pose overrides. Override publication advances a separate generation, leaving the version and the session's reader unchanged. If another node's displayed rotation changes mid-gesture through an override, snapping can still align to the angle cached before the change.
