# prefs-schema_3 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked preset definitions, preference value repair, scope selection and writes, schema metadata, and display-value decoding.

## Findings

- **Repair can throw while restoring a nonempty custom collection** (medium, existing ledger finding, still present). `packages/prefs-schema/src/repair.ts:109` and line 124 pass the collection's `item` directly into recursive repair. A custom list or map leaf without an item schema can reach those branches, where repair throws instead of returning a usable value.

No new distinct finding confirmed in this pass.
