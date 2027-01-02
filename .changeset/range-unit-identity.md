---
"@weasel-js/quantity": minor
---

Ranges can share a unit across display kinds. Formatters can set the optional `Part.unit` field to the canonical catalog name or raw unit name. Two matching unit tails share the last endpoint's spelling and spacing. Custom kinds that omit the field share only when the kind, display unit, and tag agree.

<!-- entry: fix api -->
