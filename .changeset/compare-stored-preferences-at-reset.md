---
"@weasel-js/prefs": minor
---

Encoded preferences use their displayed values to decide whether a reset is needed.

`prefStoredIsAtReset` compares a stored value to its reset value using the preference's encoding and optional sibling values. `PrefsSource.isAtReset` takes the leaf to answer for as an optional second argument, as
`valueAt` does, so an alias whose target shares its path with another leaf resets to its target's own default.

<!-- entry: rank=10 fix api -->
