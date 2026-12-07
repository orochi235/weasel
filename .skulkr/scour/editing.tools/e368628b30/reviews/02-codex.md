# editing.tools — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. The refreshed pass traced the opacity scrub changes through descendant selection, paint snapshots, wheel steps, and scene mutation.

## Hidden descendants can set the opacity readout and be edited by a group scrub

Medium severity. Confirmed by source inspection in `packages/editing/src/tools/opacityScrub/useOpacityScrubTool.ts` at `withDescendants`, `readSnapshot`, and `snapshotsOf`. The group walk picks up hidden children that could not be selected directly. A fully opaque hidden child under a selected group can set the initial readout to 100% while the visible children are translucent. Scrubbing then edits the hidden child's stored paint and scales the visible children relative to it. Filter hidden nodes out of the paint snapshots used for group scrubbing.
