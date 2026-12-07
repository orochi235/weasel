# labkit.controls_5 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Scope included matrix target resolution, panel row and heading rendering, auto state and writes, and paired controls.

## Findings

- **Resettable toolbar groups have no group reset control** (low). `packages/labkit/src/controls/panelNode.tsx:155` dispatches a bar group before the rendering path that checks `group.resettable`. The bar renderer supplies no equivalent action. The schema permits a group to declare both options, but the rendered toolbar leaves users without its configured group reset.
