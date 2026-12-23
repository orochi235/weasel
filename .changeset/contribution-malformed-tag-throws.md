---
"@weasel-js/routing": patch
---

Registering a contribution with a malformed capability tag, such as `*.create`, throws and names the contribution

Every mode refused such an entry, so it never ran. Write each tag as `noun.verb`; a `*` belongs only in a mode's `allows`.

<!-- entry: fix behavior -->
