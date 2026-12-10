# labkit.part1_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked instrument defaults, serialization and undo declarations, job lifecycle, kit settings, exports, and lightbox styles.

## Findings

- **An in-flight job can deliver old results to a replacement handler** (medium). `packages/labkit/src/job/useJob.ts:62` reads the latest capability's `onItem` for each event, although the iterator was created by the capability active at launch. A capability replacement with the same key and epoch leaves the run active. Its results can then be folded using the new handler's assumptions, producing incorrect state. This can occur with no cancellation and is distinct from the ledger's queued-updater issue.
