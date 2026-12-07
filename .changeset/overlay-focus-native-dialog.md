---
'@weasel-js/text-dom': patch
---

Styling applied from a control inside a native `<dialog>` or an `alertdialog` leaves focus on that control, as it already did inside a `role="dialog"` element.

<!-- entry: fix -->
