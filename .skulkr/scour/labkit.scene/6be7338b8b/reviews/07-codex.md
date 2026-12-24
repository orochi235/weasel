# labkit.scene single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked scene state and resets, undo persistence, the camera and tool adapters, guide integration, and the canvas story and styles.

## Findings

- **The Lab's zoom controls still zoom a canvas configured with zoom disabled** (low). `packages/labkit/src/scene/useSceneCamera.ts:33` treats `viewport.zoom: false` the same as an omitted option when publishing the camera. Its zoom readout remains available and the Lab's controls and shortcuts can still change the scale. The ledger's existing zoom entry covers the limits and axis of an enabled zoom, which the adapter now reads.
