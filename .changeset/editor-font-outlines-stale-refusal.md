---
'@weasel-js/editor': patch
---

`useMachineFontOutlines` reports a refused permission only for the latest switch-on, so an earlier request's refusal no longer turns the switch back off after it was turned on again.

<!-- entry: fix -->
