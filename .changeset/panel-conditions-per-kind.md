---
'@weasel-js/ui': patch
---

A selection panel over several kinds judges each kind's conditions against its own nodes only, so a field is disabled where any kind disables it, hidden only where every kind hides it, and an action pressed only where every kind has it active

`effectiveSections`' `shownOf` callback is also handed the kind's name.

<!-- entry: fix -->
