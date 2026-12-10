# apps.site.demos.part4_3 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: quantity, path editing labs, React and registry demos, and headless pixel rendering.

## Findings

1. **A headless render failure can leave the demo saying “rendering…” indefinitely.** The effect ignores warmup rejection, then calls the synchronous renderer twice inside a promise fulfillment callback (`apps/site/demos/RenderToPixelsDemo.tsx:60`). A throw in either render rejects the final promise, which has no rejection handler. The only readout update is on the success path, so the failure leaves the output blank and the initial loading text visible.
