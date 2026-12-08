# registry single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked registry ownership and ordering, event and value stores, identity and composite keys, and structural equality helpers.

## Findings

- **Strict structural comparison treats an array hole as an explicit `undefined` entry** (low). `packages/registry/src/deepEqual.ts:34` excludes array indices from the key-presence comparison. The following value comparison reads both missing indices and own indices set to `undefined` as the same value, even with `undefinedAsAbsent` off. A caller using strict comparison to suppress updates can miss this structural change.
