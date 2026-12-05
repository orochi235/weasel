---
'@weasel-js/ui': patch
---

`useFitScope` follows a new element rendered under its ref, watching it for resizes and fitting it afresh, and takes `data-fit-room`, `data-fit-spent` and `--fit-natural` off a host it lets go of, by unmounting or by moving to another. A nested scope measures `--fit-natural` only while its labels show their full forms, an outer scope's step included. A `FitLabel` whose text forms change at the same count refits its scope from the full forms.

<!-- entry: fix -->
