# routing.interactions.dispatcher_1 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on input routing, keyboard and pointer lifecycle, and ingestion previews.

## Findings

- **A drop preview can stay attached to the previous view** (medium). `packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:21` keys the preview by action ID, world point, modifiers, and MIME types. The early return at line 48 also compares action parameters but leaves out the routed view and dependencies used at line 56. When two views resolve the same action and parameters at the same local point, the next preview can be skipped, leaving feedback in the old view while the drop itself routes to the new view.
