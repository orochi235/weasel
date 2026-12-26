---
'@weasel-js/audio': major
---

Closing a caller-owned context ends every held voice with one `onDone` (or `onDrop` for one still waiting) and lets go of its worklet bookings, instead of leaving sounding voices unreported.

<!-- entry: fix -->
