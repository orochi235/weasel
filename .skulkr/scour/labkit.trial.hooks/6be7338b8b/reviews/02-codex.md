# labkit.trial.part2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked trial write and undo paths, runtime adapters, camera placement, jobs, marks, tools, and panel wiring.

## Findings

- **A group write equal to stored values can leave auto descendants unpinned** (medium). `packages/labkit/src/trial/useConfigWrites.ts:41` treats an equal value as a no-op if the exact group path is not in the auto set. A whole-group write also clears auto membership below that path, even when every stored field is already equal. Skipping that write can leave the effective value auto-resolved after a group reset or explicit update that should pin it.

The ledger already covers the separate orbit-resize and removed-job-capability findings.
