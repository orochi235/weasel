---
'@weasel-js/ui': minor
---

The arrow keys in a `RadioGroup` land on a `Radio` disabled for a reason, so its reason is read, without choosing it.

Such a radio is `aria-disabled` rather than natively `disabled`. One disabled with no reason is still passed over.

<!-- entry: behavior -->
