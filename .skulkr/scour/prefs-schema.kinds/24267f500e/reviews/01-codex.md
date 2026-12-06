# prefs-schema_2 single-pass review

Reviewed Weasel main at `65119ae9d11b99baee1faf39d92748f8909a799e`. Checked condition readers, leaf and nested value lookup, object and collection schema types, path types, and parameter defaults.

## Findings

- **Cleared preferences can still satisfy conditions that compare against their defaults** (low, existing ledger finding, still present). `packages/prefs-schema/src/judge.ts:155` substitutes `unsetValue` for an absent value, and that helper returns the declared default even when the leaf is clearable. A dependent control can therefore stay visible or enabled after the user clears the setting and the form displays it as empty.
- **An unscoped preference can be read as a scoped override** (low, existing ledger finding, still present). `packages/prefs-schema/src/judge.ts:156` chooses scoped interpretation based on the value's shape alone. It can change what conditions read from an ordinary value when that value has the structure of a scope record, even though the leaf declares no scopes.

No new distinct finding confirmed in this pass.
