---
'@weasel-js/gestures': minor
---

`createPointerRecognizer` takes `multitouch: false` for a surface with no multitouch, where each finger is a pointer of its own

Its presses are all dispatched, no `multitouch` event is made, and one finger's lift or cancel leaves another's drag alone. The default is unchanged.

<!-- entry: api -->
