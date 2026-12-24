# parallax single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked view derivation and draw delegation, live plane options, subscription lifecycles, tile selection and culling, and public exports.

## Findings

- **A live parallax layer can leave a redraw subscription behind after an error** (low). `packages/parallax/src/createParallaxLayer.ts:54` subscribes to its child layers before subscribing to the plane. If the plane subscription throws, the child subscriptions are left attached. The returned cleanup also stops before removing the plane listener if child cleanup throws. The layer can therefore retain callbacks and request redraws after subscription setup failed or after the layer was removed.
