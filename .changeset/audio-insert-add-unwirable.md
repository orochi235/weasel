---
'@weasel-js/audio': patch
---

An insert effect that cannot be wired into a bus, such as one built on another context, makes `add` throw and leaves the chain as it was.

<!-- entry: fix -->
