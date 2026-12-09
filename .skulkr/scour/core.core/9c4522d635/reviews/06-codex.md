# Weasel single-pass review of core.core

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 27 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Core adapters, selection, streaming, stylus input, and serialization | 1 |

## D1. Stable stringify treats an array hole as explicit null

- Where `packages/core/src/core/stableStringify.ts:29` (`stableStringify`)
- Severity low
- Scenario A caller uses the returned string as an equality key for sparse arrays. A one-slot array with a hole and a one-slot array containing null both produce the same key, although reading their first slots gives different values. The serializer documents distinct strings for distinct values and already uses a tag for an explicit undefined array item.
- Evidence Read-only Node probe against the implementation on main. `Array(1)` and `[null]` both produced `[null]`; `[undefined]` produced a tagged element.

Stopped after the requested single pass.
